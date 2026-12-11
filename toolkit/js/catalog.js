/*
 * PowerShell Toolkit: script catalogue and generators.
 *
 * This file has no DOM dependencies, so it runs in the browser and in Node
 * (tools/test-generators.js uses it to generate every script and parse-check
 * the output with PowerShell).
 *
 * Rules every generator follows:
 *   - User input is only ever emitted inside single-quoted PowerShell strings
 *     (via sq()) or XML-escaped task definitions (via xml()). Never inside
 *     double-quoted / expandable strings.
 *   - No generator asks for, or emits, a password, secret, key or token.
 *   - Everything runs locally. Nothing is sent anywhere.
 */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  // PowerShell treats curly single quotes as quote characters too, so they are doubled as well.
  const QUOTES = /['\u2018\u2019\u201A\u201B]/g;
  const sq = v => "'" + String(v).replace(QUOTES, m => m + m) + "'";
  const xml = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const bool = b => (b ? '$true' : '$false');
  const psArray = items => items.length ? '@(\n' + items.map(i => '    ' + sq(i)).join(',\n') + '\n)' : '@()';
  const today = () => new Date().toISOString().slice(0, 10);
  const fileSafe = s => String(s).replace(/[^A-Za-z0-9._-]+/g, '');

  const DEFAULT_ROOT = 'C:\\ProgramData\\EndpointTools';
  const PATTERNS = {
    taskName: { re: /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,63}$/, msg: 'Letters, numbers, spaces, dots, dashes and underscores only (max 64).' },
    winPath: { re: /^[A-Za-z]:(\\[^\\/:*?"<>|`$'\r\n]+)+\\?$/, msg: 'An absolute Windows path such as C:\\ProgramData\\EndpointTools (no quotes, $ or backticks).' },
    plain: { re: /^[A-Za-z0-9 ()._-]*$/, msg: 'Letters, numbers, spaces, brackets, dots and dashes only.' },
    logName: { re: /^[A-Za-z0-9 _./-]+$/, msg: 'A Windows event log name such as System or Microsoft-Windows-WLAN-AutoConfig/Operational.' },
    time: { re: /^([01]\d|2[0-3]):[0-5]\d$/, msg: '24-hour time, e.g. 08:30.' },
    wildcard: { re: /^[^'"`$\r\n]*$/, msg: 'No quotes, $ or backticks.' }
  };
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  /* Things that look like credentials. Used to refuse generation, not just to warn. */
  const SECRET_PATTERNS = [
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
    [/ConvertTo-SecureString\s+(-String\s+)?["']/i, 'a plaintext password passed to ConvertTo-SecureString'],
    [/\b(pass(word)?|pwd|secret|api[_-]?key|token|client[_-]?secret)\b\s*[:=]\s*["'][^"'\s]{4,}/i, 'a hardcoded password, key or token'],
    [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
    [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./, 'a JWT / bearer token'],
    [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'a Slack token'],
    [/\b(sk|rk)-[A-Za-z0-9]{20,}/, 'an API key'],
    [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
    [/https:\/\/[^\s'"]*(webhook\.office\.com|logic\.azure\.com|hooks\.slack\.com)[^\s'"]*/i, 'a webhook URL (these act as credentials)']
  ];
  function findSecret(text) {
    for (const [re, label] of SECRET_PATTERNS) if (re.test(String(text))) return label;
    return null;
  }

  function header(o) {
    const L = ['<#', '.SYNOPSIS', '    ' + o.title, '', '.DESCRIPTION'];
    o.desc.forEach(d => L.push('    ' + d));
    L.push('', '.NOTES', '    Generated : ' + today(), '    Source    : PowerShell Toolkit by Carlo Cunanan', '    Run as    : ' + o.runAs);
    if (o.deploy) L.push('    Deploy as : ' + o.deploy);
    if (o.credit) L.push('    Credit    : ' + o.credit);
    L.push('', '    Contains no credentials, and none should be added. Review it and', '    test on a pilot device before deploying it widely.', '#>', '');
    return L.join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* Task Scheduler building blocks (my standard deployment pattern)    */
  /* ------------------------------------------------------------------ */

  const query = (log, xpath) => xml(`<QueryList><Query Id="0" Path="${log}"><Select Path="${log}">${xpath}</Select></Query></QueryList>`);
  function eventTrigger(log, xpath, delay) {
    return `    <EventTrigger>\n      <Enabled>true</Enabled>\n      <Subscription>${query(log, xpath)}</Subscription>` +
      (delay ? `\n      <Delay>PT${delay}S</Delay>` : '') + '\n    </EventTrigger>';
  }
  const TRIG = {
    logon: () => '    <LogonTrigger>\n      <Enabled>true</Enabled>\n    </LogonTrigger>',
    unlock: () => '    <SessionStateChangeTrigger>\n      <Enabled>true</Enabled>\n      <StateChange>SessionUnlock</StateChange>\n    </SessionStateChangeTrigger>',
    startup: () => '    <BootTrigger>\n      <Enabled>true</Enabled>\n    </BootTrigger>',
    wake: d => eventTrigger('System', "*[System[Provider[@Name='Microsoft-Windows-Power-Troubleshooter'] and EventID=1]]", d),
    battery: () => eventTrigger('System', `*[System[(EventID=105)]] and *[System[Provider[@Name="Microsoft-Windows-Kernel-Power"]]] and *[EventData[Data[@Name="AcOnline"] and (Data='false')]]`),
    daily: t => `    <CalendarTrigger>\n      <StartBoundary>2025-01-01T${t}:00</StartBoundary>\n      <Enabled>true</Enabled>\n      <ScheduleByDay>\n        <DaysInterval>1</DaysInterval>\n      </ScheduleByDay>\n    </CalendarTrigger>`,
    event: (log, id, d) => eventTrigger(log, `*[System[EventID=${id}]]`, d)
  };

  function taskXml(o) {
    const principal = o.runAs === 'system'
      ? '      <UserId>S-1-5-18</UserId>\n      <RunLevel>HighestAvailable</RunLevel>'
      : `      <GroupId>S-1-5-32-545</GroupId>\n      <RunLevel>${o.runLevel === 'highest' ? 'HighestAvailable' : 'LeastPrivilege'}</RunLevel>`;
    return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Author>EndpointTools</Author>
    <Description>${xml(o.description)}</Description>
    <URI>\\${xml(o.name)}</URI>
  </RegistrationInfo>
  <Triggers>
${o.triggers.join('\n')}
  </Triggers>
  <Principals>
    <Principal id="Author">
${principal}
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>${o.startWhenAvailable ? 'true' : 'false'}</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>${o.limit || 'PT72H'}</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${xml(o.command)}</Command>
      <Arguments>${xml(o.args)}</Arguments>
    </Exec>
  </Actions>
</Task>`;
  }

  /** Builds the payload-launch command for a task. */
  function launcher(scriptPath, consoleMode) {
    return consoleMode === 'headless'
      ? { command: 'conhost.exe', args: `--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"` }
      : { command: 'powershell.exe', args: `-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${scriptPath}"` };
  }

  /**
   * The deployer pattern: Install / Detect / Uninstall scripts for a scheduled task.
   * o = { name, root, payload|null, xml, lockAcl, meta:{title,desc,runAs}, pre:[lines], detect, uninstall }
   */
  function deployer(o) {
    const base = fileSafe(o.name);
    const hasPayload = o.payload != null;
    const vars = [
      `$TaskName    = ${sq(o.name)}`,
      `$InstallRoot = ${sq(o.root)}`,
      hasPayload ? '$ScriptDir   = Join-Path $InstallRoot "Scripts\\$TaskName"' : null,
      '$XmlDir      = Join-Path $InstallRoot "XML\\$TaskName"',
      hasPayload ? '$ScriptPath  = Join-Path $ScriptDir "$TaskName.ps1"' : null,
      '$XmlPath     = Join-Path $XmlDir "$TaskName.xml"'
    ].filter(Boolean).join('\n');

    let s = header({ title: o.meta.title + ': installer', desc: o.meta.desc, runAs: 'SYSTEM (elevated)', deploy: 'Intune platform script, or the install command of a Win32 app' });
    s += `$ErrorActionPreference = 'Stop'\n\n${vars}\n\n`;
    s += `# STEP. Folders\nforeach ($dir in @(${hasPayload ? '$ScriptDir, ' : ''}$XmlDir)) {\n    if (-not (Test-Path -Path $dir)) {\n        New-Item -Path $dir -ItemType Directory -Force | Out-Null\n    }\n}\n\n`;
    if (o.lockAcl) {
      s += `# STEP. Lock the install folder: SYSTEM and Administrators get full control, standard users can only read and run.
#    Stops users tampering with a payload that runs elevated.
$acl = Get-Acl -Path $InstallRoot
$acl.SetAccessRuleProtection($true, $false)
@(
    @('S-1-5-18',     'FullControl'),
    @('S-1-5-32-544', 'FullControl'),
    @('S-1-5-32-545', 'ReadAndExecute')
) | ForEach-Object {
    $sid  = New-Object System.Security.Principal.SecurityIdentifier($_[0])
    $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($sid, $_[1], 'ContainerInherit,ObjectInherit', 'None', 'Allow')
    $acl.AddAccessRule($rule)
}
Set-Acl -Path $InstallRoot -AclObject $acl\n\n`;
    }
    if (o.pre && o.pre.length) s += o.pre.join('\n') + '\n\n';
    if (hasPayload) {
      s += `# STEP. Payload: the script the task runs\n$Payload = @'\n${o.payload}\n'@\nSet-Content -Path $ScriptPath -Value $Payload -Encoding UTF8 -Force\nWrite-Output "Payload written to $ScriptPath"\n\n`;
    }
    s += `# STEP. Task definition (UTF-16 to match the XML declaration)\n$TaskXml = @'\n${o.xml}\n'@\nSet-Content -Path $XmlPath -Value $TaskXml -Encoding Unicode -Force\n\n`;
    s += `# STEP. Register. Removes any previous version first, so the script is safe to re-run.
try {
    if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Output "Removed previous task '$TaskName'."
    }
    Register-ScheduledTask -TaskName $TaskName -Xml (Get-Content -Path $XmlPath -Raw) | Out-Null
    Write-Output "Registered task '$TaskName'."
    exit 0
}
catch {
    Write-Error "Failed to register task '$TaskName': $_"
    exit 1
}
`;
    let step = 0;
    s = s.replace(/^# STEP\. /gm, () => `# ${++step}. `);
    const files = [{ name: `Install-${base}.ps1`, code: s }];

    if (o.detect) {
      let d = header({ title: o.meta.title + ': detection', desc: ['Exit 0 when the task is installed and enabled, exit 1 when it is not.'], runAs: 'SYSTEM', deploy: 'Win32 app custom detection script, or Remediations detection script' });
      d += `$TaskName = ${sq(o.name)}\n`;
      if (hasPayload) d += `$ScriptPath = Join-Path ${sq(o.root)} "Scripts\\$TaskName\\$TaskName.ps1"\n`;
      d += `\n$task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue\nif ($task -and $task.State -ne 'Disabled'${hasPayload ? ' -and (Test-Path -Path $ScriptPath)' : ''}) {\n    Write-Output "Installed: $TaskName"\n    exit 0\n}\nWrite-Output "Missing: $TaskName"\nexit 1\n`;
      files.push({ name: `Detect-${base}.ps1`, code: d });
    }
    if (o.uninstall) {
      let u = header({ title: o.meta.title + ': uninstaller', desc: ['Removes the scheduled task and its files. Leaves the shared install root alone.'], runAs: 'SYSTEM (elevated)', deploy: 'Win32 app uninstall command' });
      u += `$TaskName    = ${sq(o.name)}\n$InstallRoot = ${sq(o.root)}\n\nif (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {\n    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false\n    Write-Output "Removed task '$TaskName'."\n}\nforeach ($sub in @('Scripts', 'XML')) {\n    $dir = Join-Path $InstallRoot "$sub\\$TaskName"\n    if (Test-Path -Path $dir) {\n        Remove-Item -Path $dir -Recurse -Force\n        Write-Output "Removed $dir"\n    }\n}\nexit 0\n`;
      files.push({ name: `Uninstall-${base}.ps1`, code: u });
    }
    return files;
  }

  /* Shared field sets for task-based scripts */
  const taskFields = (name, opts = {}) => [
    { id: 'taskName', group: 'Deployment', label: 'Task name', type: 'text', default: name, pattern: 'taskName', help: 'Shown in Task Scheduler, and used for file and folder names.' },
    { id: 'root', group: 'Deployment', label: 'Install folder', type: 'text', default: DEFAULT_ROOT, pattern: 'winPath', help: 'Payloads go in <folder>\\Scripts\\<task>, definitions in <folder>\\XML\\<task>.' },
    opts.noPayload ? null : { id: 'console', group: 'Deployment', label: 'Console window', type: 'select', default: 'headless', options: [['headless', 'None (conhost --headless, Windows 11)'], ['hidden', 'Hidden window (works everywhere, may flash)']] },
    { id: 'lockAcl', group: 'Deployment', label: 'Lock the install folder so standard users can’t modify it', type: 'checkbox', default: true },
    { id: 'detect', group: 'Deployment', label: 'Include an Intune detection script', type: 'checkbox', default: true },
    { id: 'uninstall', group: 'Deployment', label: 'Include an uninstall script', type: 'checkbox', default: true }
  ].filter(Boolean);

  /* ------------------------------------------------------------------ */
  /* Catalogue                                                           */
  /* ------------------------------------------------------------------ */

  const categories = [
    { id: 'behaviour', name: 'Endpoint behaviour', blurb: 'Event-driven policies that make the device do the right thing at the right moment, delivered as scheduled tasks.' },
    { id: 'ops', name: 'Intune repair & operations', blurb: 'The first-response scripts for when a device stops behaving: sync, restart, redeploy, reset.' },
    { id: 'security', name: 'Security & recovery', blurb: 'Lock a lost device down without wiping it, then put it back exactly as it was.' },
    { id: 'reporting', name: 'Reporting & visibility', blurb: 'One pass, every data point I need to triage a device, and nothing that isn’t needed.' }
  ];

  const scripts = [];

  /* ---------------- 1. Scheduled Task Deployer ---------------- */
  scripts.push({
    id: 'task-deployer',
    category: 'behaviour',
    title: 'Scheduled Task Deployer',
    problem: 'Intune runs a script once. Plenty of fixes need to run every time something happens on the device.',
    pitch: 'The house template behind most of my endpoint fixes. One Intune-deployable script drops a payload, writes a Task Scheduler definition and registers it, safely and repeatably.',
    story: 'Intune can push a script once, but a lot of fleet problems need something to happen every time an event fires: on logon, on unlock, when Wi-Fi changes, when the charger is pulled. I standardised that into one pattern, and BrightnessCap, the display fix and several network policies all ship on it.',
    highlights: [
      'Idempotent: removes and re-registers the task on every run, so redeploying is always safe',
      'Event-driven triggers: logon, unlock, startup, wake, power change, daily, or any Event Log ID',
      'Optional ACL lockdown, so an elevated payload can’t be edited by a standard user',
      'Generates matching detection and uninstall scripts for a clean Win32 app lifecycle'
    ],
    tags: ['Task Scheduler', 'Intune', 'ACLs', 'Event Log'],
    runs: 'SYSTEM via Intune',
    fields: [
      { id: 'payload', group: 'Payload', label: 'Script the task runs', type: 'code', default: "# Runs every time a trigger fires.\n$log = Join-Path $env:TEMP 'EndpointTools-task.log'\nAdd-Content -Path $log -Value \"$(Get-Date -Format s) ran as $([Environment]::UserName)\"", help: 'Plain PowerShell. Don’t put credentials in here: the generator refuses anything that looks like one.' },
      { id: 'tLogon', group: 'Triggers', label: 'At user logon', type: 'checkbox', default: true },
      { id: 'tUnlock', group: 'Triggers', label: 'On session unlock', type: 'checkbox', default: false },
      { id: 'tStartup', group: 'Triggers', label: 'At startup', type: 'checkbox', default: false },
      { id: 'tWake', group: 'Triggers', label: 'On wake from sleep', type: 'checkbox', default: false },
      { id: 'tBattery', group: 'Triggers', label: 'When switching to battery', type: 'checkbox', default: false },
      { id: 'tDaily', group: 'Triggers', label: 'Daily at a set time', type: 'checkbox', default: false },
      { id: 'dailyAt', group: 'Triggers', label: 'Daily time', type: 'text', default: '08:30', pattern: 'time', showIf: c => c.tDaily },
      { id: 'tEvent', group: 'Triggers', label: 'On a specific Event Log event', type: 'checkbox', default: false },
      { id: 'eventLog', group: 'Triggers', label: 'Event log', type: 'text', default: 'Microsoft-Windows-WLAN-AutoConfig/Operational', pattern: 'logName', showIf: c => c.tEvent },
      { id: 'eventId', group: 'Triggers', label: 'Event ID', type: 'number', default: 8001, min: 1, max: 65535, showIf: c => c.tEvent },
      { id: 'runAs', group: 'Run as', label: 'Run as', type: 'select', default: 'system', options: [['system', 'SYSTEM (machine-wide, elevated)'], ['users', 'The signed-in user (Users group)']] },
      { id: 'runLevel', group: 'Run as', label: 'Privilege level', type: 'select', default: 'least', options: [['least', 'Least privilege'], ['highest', 'Highest available']], showIf: c => c.runAs === 'users' },
      { id: 'limit', group: 'Run as', label: 'Stop the task if it runs longer than', type: 'select', default: 'PT1H', options: [['PT5M', '5 minutes'], ['PT1H', '1 hour'], ['PT72H', '3 days'], ['PT0S', 'Never']] },
      ...taskFields('MyEndpointTask')
    ],
    validate(c) {
      const any = c.tLogon || c.tUnlock || c.tStartup || c.tWake || c.tBattery || c.tDaily || c.tEvent;
      if (!any) return 'Pick at least one trigger.';
      if (/^'@/m.test(c.payload)) return "A payload line can’t start with '@ (it would close the here-string).";
      if (!c.payload.trim()) return 'The payload is empty.';
      return null;
    },
    generate(c) {
      const t = [];
      if (c.tLogon) t.push(TRIG.logon());
      if (c.tUnlock) t.push(TRIG.unlock());
      if (c.tStartup) t.push(TRIG.startup());
      if (c.tWake) t.push(TRIG.wake(5));
      if (c.tBattery) t.push(TRIG.battery());
      if (c.tDaily) t.push(TRIG.daily(c.dailyAt));
      if (c.tEvent) t.push(TRIG.event(c.eventLog, c.eventId));
      const path = `${c.root}\\Scripts\\${c.taskName}\\${c.taskName}.ps1`;
      const l = launcher(path, c.console);
      return deployer({
        name: c.taskName, root: c.root, payload: c.payload, lockAcl: c.lockAcl, detect: c.detect, uninstall: c.uninstall,
        meta: { title: c.taskName, desc: ['Installs a payload script and registers a scheduled task that runs it.'] },
        xml: taskXml({ name: c.taskName, description: 'Deployed by EndpointTools', triggers: t, runAs: c.runAs, runLevel: c.runLevel, limit: c.limit, startWhenAvailable: true, ...l })
      });
    }
  });

  /* ---------------- 2. Brightness Cap ---------------- */
  scripts.push({
    id: 'brightness-cap',
    category: 'behaviour',
    title: 'Brightness Cap',
    problem: 'Laptops were flat by mid-afternoon because brightness sat at 100% all day.',
    pitch: 'Caps screen brightness while a laptop is on battery, so it lasts a full working day.',
    story: 'Devices were dying by the afternoon because brightness sat at 100%. Rather than lock brightness permanently, this only activates when the charger is pulled and gets out of the way the moment power returns.',
    highlights: [
      'Fires on the Kernel-Power AC→battery event, so nothing polls while plugged in',
      'Exits as soon as the device is back on AC power',
      'Uses CIM instead of the deprecated WMI cmdlets, so it is PowerShell 7-ready',
      'Built on the Scheduled Task Deployer pattern'
    ],
    tags: ['WMI/CIM', 'Power', 'Task Scheduler'],
    runs: 'Signed-in user, via a task installed by SYSTEM',
    fields: [
      { id: 'max', group: 'Behaviour', label: 'Maximum brightness (%)', type: 'number', default: 70, min: 10, max: 100 },
      { id: 'interval', group: 'Behaviour', label: 'Check every (seconds)', type: 'number', default: 3, min: 1, max: 300 },
      { id: 'stopOnAc', group: 'Behaviour', label: 'Stop when plugged back in', type: 'checkbox', default: true },
      { id: 'trigger', group: 'Behaviour', label: 'Start the cap', type: 'select', default: 'battery', options: [['battery', 'When switching to battery'], ['both', 'On battery and at logon'], ['logon', 'At logon only']] },
      ...taskFields('BrightnessCap')
    ],
    generate(c) {
      const payload = `$MaxBrightness     = ${c.max}
$IntervalSeconds   = ${c.interval}
$StopWhenPluggedIn = ${bool(c.stopOnAc)}

$methods = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $methods) {
    Write-Output 'No display with software brightness control found. Exiting.'
    exit 0
}
Write-Output "Brightness cap active: limiting to $MaxBrightness%."

while ($true) {
    if ($StopWhenPluggedIn) {
        $power = Get-CimInstance -Namespace root/WMI -ClassName BatteryStatus -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($power -and $power.PowerOnline) {
            Write-Output 'Back on AC power. Stopping.'
            break
        }
    }
    $current = (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness | Select-Object -First 1).CurrentBrightness
    if ($current -gt $MaxBrightness) {
        Invoke-CimMethod -InputObject $methods -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$MaxBrightness } | Out-Null
    }
    Start-Sleep -Seconds $IntervalSeconds
}`;
      const t = [];
      if (c.trigger !== 'logon') t.push(TRIG.battery());
      if (c.trigger !== 'battery') t.push(TRIG.logon());
      const l = launcher(`${c.root}\\Scripts\\${c.taskName}\\${c.taskName}.ps1`, c.console);
      return deployer({
        name: c.taskName, root: c.root, payload, lockAcl: c.lockAcl, detect: c.detect, uninstall: c.uninstall,
        meta: { title: 'Brightness Cap', desc: [`Caps display brightness at ${c.max}% while the device is on battery.`] },
        xml: taskXml({ name: c.taskName, description: `Caps brightness at ${c.max}% on battery`, triggers: t, runAs: 'users', runLevel: 'highest', limit: 'PT72H', startWhenAvailable: true, ...l })
      });
    }
  });

  /* ---------------- 3. Auto Display Mode ---------------- */
  scripts.push({
    id: 'display-mode',
    category: 'behaviour',
    title: 'Auto Display Mode',
    problem: 'Wireless display adapters connected in Extend mode, so presenters were showing an empty desktop.',
    pitch: 'Forces Duplicate mode the moment a wireless display adapter connects, so what the presenter sees is what the room sees.',
    story: 'Presenters were losing the first five minutes of every session hunting for Win+P. The fix runs DisplaySwitch.exe directly from Task Scheduler. No PowerShell runs at trigger time, so AppLocker script rules for standard users never get in the way.',
    highlights: [
      'Triggers on the Plug-and-Play audit event (6416) the instant a display device arrives',
      'Turns on the audit subcategory by GUID, so it works on any Windows display language',
      'No script at runtime, so it is unaffected by script-blocking policies',
      'Optional logon, unlock and wake triggers as a safety net'
    ],
    tags: ['Task Scheduler', 'Audit policy', 'AppLocker-safe'],
    runs: 'Signed-in user, via a task installed by SYSTEM',
    fields: [
      { id: 'mode', group: 'Behaviour', label: 'Display mode', type: 'select', default: '/clone', options: [['/clone', 'Duplicate'], ['/extend', 'Extend'], ['/external', 'Second screen only'], ['/internal', 'PC screen only']] },
      { id: 'onDevice', group: 'Behaviour', label: 'When a display device connects', type: 'checkbox', default: true },
      { id: 'deviceName', group: 'Behaviour', label: 'Also match this adapter name (optional)', type: 'text', default: 'spacedesk Graphics Adapter', pattern: 'plain', showIf: c => c.onDevice, help: 'Wireless adapters often don’t report as class "Display", so match them by name too.' },
      { id: 'onLogon', group: 'Behaviour', label: 'At logon', type: 'checkbox', default: false },
      { id: 'onUnlock', group: 'Behaviour', label: 'On unlock', type: 'checkbox', default: false },
      { id: 'onWake', group: 'Behaviour', label: 'On wake from sleep', type: 'checkbox', default: false },
      { id: 'delay', group: 'Behaviour', label: 'Delay after the event (seconds)', type: 'number', default: 5, min: 0, max: 120 },
      ...taskFields('AutoDisplayMode', { noPayload: true })
    ],
    validate: c => (c.onDevice || c.onLogon || c.onUnlock || c.onWake) ? null : 'Pick at least one trigger.',
    generate(c) {
      const t = [];
      if (c.onDevice) {
        const match = c.deviceName ? `(Data[@Name='ClassName']='Display' or Data[@Name='DeviceName']='${c.deviceName}')` : "Data[@Name='ClassName']='Display'";
        t.push(eventTrigger('Security', `*[System[Provider[@Name='Microsoft-Windows-Security-Auditing'] and EventID=6416] and EventData[${match}]]`, c.delay));
      }
      if (c.onLogon) t.push(TRIG.logon());
      if (c.onUnlock) t.push(TRIG.unlock());
      if (c.onWake) t.push(TRIG.wake(c.delay));
      const pre = c.onDevice ? ['# Event 6416 is only logged when "Plug and Play Events" auditing is on.', '# The GUID is used instead of the name, which is localised on non-English Windows.', "auditpol.exe /set /subcategory:'{0CCE9248-69AE-11D9-BED3-505054503030}' /success:enable | Out-Null"] : [];
      return deployer({
        name: c.taskName, root: c.root, payload: null, lockAcl: c.lockAcl, detect: c.detect, uninstall: c.uninstall, pre,
        meta: { title: 'Auto Display Mode', desc: [`Switches the display mode (DisplaySwitch.exe ${c.mode}) when the chosen events fire.`] },
        xml: taskXml({ name: c.taskName, description: `Sets display mode ${c.mode}`, triggers: t, runAs: 'users', runLevel: 'least', limit: 'PT1M', command: 'C:\\Windows\\System32\\DisplaySwitch.exe', args: c.mode })
      });
    }
  });

  /* ---------------- 4. Touchscreen Toggle ---------------- */
  scripts.push({
    id: 'touchscreen',
    category: 'behaviour',
    title: 'Touchscreen Toggle',
    problem: 'Failing screens ghost-touched on their own, leaving devices unusable until the repair part arrived.',
    pitch: 'Turns touch digitisers on or off across a fleet: for exam devices, or for failing screens that ghost-touch until a repair arrives.',
    story: 'Ghost touches on ageing Surface screens made devices unusable while waiting on parts. Disabling the digitiser remotely kept people working, and the matching enable script restores it after the repair.',
    highlights: [
      'Matches by friendly name or hardware ID, so it works on any OEM, not just Surface',
      'Falls back to pnputil when the PnP cmdlets fail on Surface firmware',
      'Can generate the enable and disable scripts as a matching pair'
    ],
    tags: ['PnP', 'Hardware', 'Intune'],
    runs: 'SYSTEM (elevated)',
    fields: [
      { id: 'action', group: 'Behaviour', label: 'Action', type: 'select', default: 'Disable', options: [['Disable', 'Disable touch'], ['Enable', 'Enable touch']] },
      { id: 'both', group: 'Behaviour', label: 'Also generate the opposite script', type: 'checkbox', default: true },
      { id: 'nameLike', group: 'Matching', label: 'Friendly name matches', type: 'text', default: 'Surface Touch Screen*', pattern: 'wildcard', help: 'PowerShell -like wildcard. Try "*touch screen*" for other OEMs.' },
      { id: 'idLike', group: 'Matching', label: 'Or hardware instance ID matches', type: 'text', default: 'ACPI\\MSHW046*', pattern: 'wildcard', help: 'Leave blank to match by name only.' }
    ],
    validate: c => (c.nameLike || c.idLike) ? null : 'Give a name or instance ID pattern to match.',
    generate(c) {
      const one = action => {
        const verb = action === 'Disable' ? 'disable' : 'enable';
        let s = header({ title: `${action} touchscreen`, desc: [`${action}s every touchscreen device matching the patterns below.`], runAs: 'SYSTEM or an elevated administrator', deploy: 'Intune platform script, or a Remediations script' });
        s += `$FriendlyNameLike = ${sq(c.nameLike)}\n$InstanceIdLike   = ${sq(c.idLike)}\n\n`;
        s += `$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Error 'Run this script as Administrator or SYSTEM.'
    exit 1
}

$devices = Get-PnpDevice -ErrorAction SilentlyContinue | Where-Object {
    ($FriendlyNameLike -and $_.FriendlyName -like $FriendlyNameLike) -or
    ($InstanceIdLike -and $_.InstanceId -like $InstanceIdLike)
}

if (-not $devices) {
    Write-Output 'No matching touchscreen devices found.'
    exit 0
}

$failed = 0
foreach ($dev in $devices) {
    Write-Output "${action === 'Disable' ? 'Disabling' : 'Enabling'}: $($dev.FriendlyName) [$($dev.InstanceId)]"
    try {
        ${action}-PnpDevice -InstanceId $dev.InstanceId -Confirm:$false -ErrorAction Stop
    }
    catch {
        # Surface firmware often rejects the PnP cmdlet; pnputil usually succeeds.
        pnputil.exe /${verb}-device "$($dev.InstanceId)" | Out-Null
        if ($LASTEXITCODE -ne 0) { $failed++ ; Write-Warning "Could not ${verb} $($dev.InstanceId)" }
    }
}

if ($failed) { exit 1 }
Write-Output 'Touchscreen ${verb}d.'
exit 0
`;
        return { name: `${action}-Touchscreen.ps1`, code: s };
      };
      const files = [one(c.action)];
      if (c.both) files.push(one(c.action === 'Disable' ? 'Enable' : 'Disable'));
      return files;
    }
  });

  /* ---------------- 5. Intune Sync & Repair ---------------- */
  scripts.push({
    id: 'intune-sync',
    category: 'ops',
    title: 'Intune Sync & Repair',
    problem: 'The app or policy hasn’t arrived, and the device’s next check-in could be hours away.',
    pitch: 'My first response to "the app or policy hasn’t arrived". It kicks every sync path Intune has instead of waiting for the next check-in.',
    story: 'A device that hasn’t checked in can sit for hours before policy lands. This fires every mechanism at once and captures the diagnostics I’d otherwise collect by hand, so the ticket either resolves itself or comes back with evidence.',
    highlights: [
      'Restarts the Intune Management Extension (Win32 apps, scripts, remediations)',
      'Fires every EnterpriseMgmt scheduled task to force an MDM policy sync',
      'Re-triggers MDM auto-enrolment and captures dsregcmd and MDM event-log diagnostics',
      'Each step is isolated, so one failure doesn’t stop the rest'
    ],
    tags: ['Intune', 'MDM', 'Diagnostics'],
    runs: 'SYSTEM or an elevated administrator',
    fields: [
      { id: 'ime', group: 'Steps', label: 'Restart the Intune Management Extension', type: 'checkbox', default: true },
      { id: 'tasks', group: 'Steps', label: 'Run the EnterpriseMgmt sync tasks', type: 'checkbox', default: true },
      { id: 'enroll', group: 'Steps', label: 'Re-trigger MDM auto-enrolment', type: 'checkbox', default: true },
      { id: 'dsreg', group: 'Steps', label: 'Print the Entra join status (dsregcmd)', type: 'checkbox', default: true },
      { id: 'events', group: 'Steps', label: 'Recent MDM diagnostic events to show (0 to skip)', type: 'number', default: 20, min: 0, max: 200 },
      { id: 'syncApp', group: 'Steps', label: 'Open the Company Portal sync (only works in a user session)', type: 'checkbox', default: false }
    ],
    validate: c => (c.ime || c.tasks || c.enroll || c.dsreg || c.events || c.syncApp) ? null : 'Pick at least one step.',
    generate(c) {
      let s = header({ title: 'Intune Sync & Repair', desc: ['Forces an immediate Intune check-in through every available path and prints diagnostics.'], runAs: 'SYSTEM or an elevated administrator', deploy: 'Run locally, via Remediations (on demand), or from a remote shell' });
      s += "$ErrorActionPreference = 'Continue'\n$problems = 0\nWrite-Output '== Intune sync and repair =='\n\n";
      if (c.ime) s += `# Intune Management Extension: Win32 apps, platform scripts, remediations
try {
    Restart-Service -Name IntuneManagementExtension -Force -ErrorAction Stop
    Write-Output '[OK] Restarted Intune Management Extension'
}
catch { Write-Output "[WARN] IME restart failed or not installed: $($_.Exception.Message)"; $problems++ }

`;
      if (c.tasks) s += `# MDM policy sync: every EnterpriseMgmt task
$tasks = Get-ScheduledTask -TaskPath '\\Microsoft\\Windows\\EnterpriseMgmt\\*' -ErrorAction SilentlyContinue
if ($tasks) {
    foreach ($t in $tasks) {
        try { Start-ScheduledTask -TaskName $t.TaskName -TaskPath $t.TaskPath -ErrorAction Stop; Write-Output "[OK] Started $($t.TaskName)" }
        catch { Write-Output "[WARN] Could not start $($t.TaskName)" }
    }
}
else { Write-Output '[WARN] No EnterpriseMgmt tasks found. The device may not be MDM-enrolled.'; $problems++ }

`;
      if (c.enroll) s += `# MDM auto-enrolment refresh
$enroller = Join-Path $env:WINDIR 'System32\\deviceenroller.exe'
if (Test-Path -Path $enroller) { & $enroller /c /AutoEnrollMDM; Write-Output '[OK] Triggered AutoEnrollMDM' }
else { Write-Output '[WARN] deviceenroller.exe not found'; $problems++ }

`;
      if (c.dsreg) s += `# Entra ID join state (the lines that matter for Intune)
dsregcmd.exe /status | Select-String -Pattern 'AzureAdJoined', 'DomainJoined', 'TenantName', 'DeviceId', 'AzureAdPrt ' | ForEach-Object { $_.Line.Trim() }

`;
      if (c.events) s += `# Recent MDM diagnostic events
Get-WinEvent -LogName 'Microsoft-Windows-DeviceManagement-Enterprise-Diagnostics-Provider/Admin' -MaxEvents ${c.events} -ErrorAction SilentlyContinue |
    Select-Object TimeCreated, Id, LevelDisplayName, @{ n = 'Message'; e = { ($_.Message -split [Environment]::NewLine)[0] } } |
    Format-Table -AutoSize | Out-String -Width 200

`;
      if (c.syncApp) s += `# Company Portal / IME app sync (needs an interactive user session)
try { (New-Object -ComObject Shell.Application).Open('intunemanagementextension://syncapp'); Write-Output '[OK] Requested app sync' }
catch { Write-Output '[WARN] App sync URI could not be opened (no user session?)' }

`;
      s += "Write-Output \"== Completed with $problems warning(s) ==\"\nexit 0\n";
      return [{ name: 'Invoke-IntuneSyncRepair.ps1', code: s }];
    }
  });

  /* ---------------- 6. Forced Restart ---------------- */
  scripts.push({
    id: 'forced-restart',
    category: 'ops',
    title: 'Restart with Countdown',
    problem: 'Devices that hadn’t restarted in 30+ days quietly stopped applying updates and policy.',
    pitch: 'Devices that never restart stop applying updates and policy. This gives the user a visible countdown, then restarts on schedule.',
    story: 'Uptime of 30+ days was behind a surprising number of "it’s broken" tickets. Paired with an always-run detection in Intune Remediations, this became a scheduled, predictable fix that warns users before it acts instead of surprising them.',
    highlights: [
      'Auto-dismissing notices, so popups don’t stack on screen',
      'Choice of a custom message loop or the native Windows shutdown warning',
      'Skips the countdown entirely when nobody is signed in',
      'Ships with the matching Remediations detection script'
    ],
    tags: ['Remediations', 'User comms', 'Uptime'],
    runs: 'SYSTEM via Intune Remediations',
    fields: [
      { id: 'seconds', group: 'Countdown', label: 'Countdown (seconds)', type: 'number', default: 120, min: 30, max: 3600 },
      { id: 'method', group: 'Countdown', label: 'How to warn the user', type: 'select', default: 'msg', options: [['msg', 'Repeating message with time left'], ['native', 'Native Windows restart warning']] },
      { id: 'every', group: 'Countdown', label: 'Remind every (seconds)', type: 'number', default: 30, min: 10, max: 600, showIf: c => c.method === 'msg' },
      { id: 'message', group: 'Countdown', label: 'Message', type: 'textarea', default: 'Your device will restart in {time}.\nPlease save your work now.\n\nUpdates will finish installing after the restart.', help: 'Use {time} for the time remaining (message mode only).' },
      { id: 'skipIfIdle', group: 'Countdown', label: 'Restart straight away if nobody is signed in', type: 'checkbox', default: true },
      { id: 'detect', group: 'Deployment', label: 'Include an always-run Remediations detection script', type: 'checkbox', default: true }
    ],
    validate: c => c.message.trim() ? null : 'The message is empty.',
    generate(c) {
      let s = header({ title: 'Restart with Countdown', desc: [`Warns the signed-in user, then force-restarts after ${c.seconds} seconds.`], runAs: 'SYSTEM', deploy: 'Remediations script (pair with the detection script)' });
      s += `$CountdownSeconds = ${c.seconds}\n`;
      if (c.method === 'msg') s += `$RemindEvery      = ${c.every}\n`;
      s += `$Message          = ${sq(c.message)}\n\n`;
      s += `$signedIn = (Get-CimInstance -ClassName Win32_ComputerSystem).UserName\n`;
      if (c.skipIfIdle) s += `if (-not $signedIn) {\n    Write-Output 'Nobody signed in. Restarting now.'\n    shutdown.exe /r /f /t 0\n    exit 0\n}\n\n`;
      if (c.method === 'msg') {
        s += `# msg.exe ships with Pro, Enterprise and Education editions. /TIME closes each notice before the next appears.
for ($remaining = $CountdownSeconds; $remaining -gt 0; $remaining -= $RemindEvery) {
    $timeLeft = '{0}:{1:00}' -f [Math]::Floor($remaining / 60), ($remaining % 60)
    $text = $Message.Replace('{time}', $timeLeft)
    if ($signedIn) { & msg.exe * /TIME:$RemindEvery $text }
    Start-Sleep -Seconds ([Math]::Min($RemindEvery, $remaining))
}

Write-Output 'Countdown finished. Restarting.'
shutdown.exe /r /f /t 0
exit 0
`;
      } else {
        s += `# Native warning: Windows shows its own restart notice and countdown.
$comment = $Message.Replace('{time}', "$([Math]::Round($CountdownSeconds / 60, 1)) minute(s)")
if ($comment.Length -gt 500) { $comment = $comment.Substring(0, 500) }
shutdown.exe /r /f /t $CountdownSeconds /c $comment
Write-Output "Restart scheduled in $CountdownSeconds seconds."
exit 0
`;
      }
      const files = [{ name: 'Remediate-RestartCountdown.ps1', code: s }];
      if (c.detect) {
        let d = header({ title: 'Restart with Countdown: detection', desc: ['Always reports "non-compliant" so the remediation runs on the Remediations schedule.', 'Swap in an uptime check if you only want to restart long-running devices.'], runAs: 'SYSTEM', deploy: 'Remediations detection script' });
        d += "Write-Output 'Restart required.'\nexit 1\n";
        files.push({ name: 'Detect-RestartCountdown.ps1', code: d });
      }
      return files;
    }
  });

  /* ---------------- 7. Win32 App Redeploy ---------------- */
  scripts.push({
    id: 'win32-redeploy',
    category: 'ops',
    title: 'Win32 App Redeploy',
    problem: 'An app says it’s installed but it’s broken, and Intune won’t try to install it again.',
    pitch: 'Forces Intune to reinstall one or all Win32 apps by clearing the extension’s cached install state and its retry schedule (GRS).',
    story: 'When an app reports "installed" but is broken, Intune won’t touch it again. Clearing its state makes the next check-in reinstall it cleanly. I adapted David Bolding’s published technique, fixed edge cases, and added targeting and a dry run.',
    highlights: [
      'Target specific App IDs or every Win32 app on the device',
      'Dry-run mode lists exactly what would be removed before you commit',
      'Includes device-context (system) installs, not just user-assigned ones',
      'Only removes GRS entries that actually reference the targeted apps'
    ],
    tags: ['Intune', 'Win32 apps', 'Registry'],
    runs: 'SYSTEM or an elevated administrator',
    credit: 'Technique by David Bolding: https://therandomadmin.com/2025/01/01/force-intune-apps-to-redeploy/',
    fields: [
      { id: 'scope', group: 'Target', label: 'Apps to redeploy', type: 'select', default: 'ids', options: [['ids', 'Specific App IDs'], ['all', 'All Win32 apps']] },
      { id: 'ids', group: 'Target', label: 'App IDs (one per line)', type: 'textarea', default: '00000000-0000-0000-0000-000000000000', showIf: c => c.scope === 'ids', help: 'The GUID at the end of the app’s URL in the Intune admin centre.' },
      { id: 'dryRun', group: 'Safety', label: 'Dry run: report only, change nothing', type: 'checkbox', default: true },
      { id: 'restart', group: 'Safety', label: 'Restart the Intune Management Extension afterwards', type: 'checkbox', default: true }
    ],
    validate(c) {
      if (c.scope !== 'ids') return null;
      const ids = c.ids.split(/\s+/).filter(Boolean);
      if (!ids.length) return 'Add at least one App ID.';
      const bad = ids.find(i => !GUID.test(i));
      return bad ? `"${bad.slice(0, 40)}" isn’t an App ID (GUID).` : null;
    },
    generate(c) {
      const ids = c.scope === 'ids' ? [...new Set(c.ids.split(/\s+/).filter(Boolean).map(s => s.toLowerCase()))] : [];
      let s = header({ title: 'Win32 App Redeploy', desc: [c.scope === 'all' ? 'Clears Intune Management Extension state for ALL Win32 apps so they reinstall.' : 'Clears Intune Management Extension state for the listed apps so they reinstall.', 'The next IME check-in redeploys them.'], runAs: 'SYSTEM or an elevated administrator', deploy: 'Run locally, from a remote shell, or as a one-off platform script', credit: 'technique by David Bolding (therandomadmin.com)' });
      s += `$DryRun = ${bool(c.dryRun)}\n\n# Empty list = every Win32 app\n$AppIds = ${psArray(ids)}\n\n$Root = 'HKLM:\\SOFTWARE\\Microsoft\\IntuneManagementExtension\\Win32Apps'\n\n`;
      s += `function Remove-ImeKey {
    param([Parameter(Mandatory)] [string] $Path)
    if ($DryRun) { Write-Output "[DRY RUN] Would remove $Path"; return }
    Remove-Item -Path $Path -Recurse -Force -ErrorAction Continue
    Write-Output "Removed $Path"
}

function Test-AppMatch {
    param([string] $Text)
    if ($AppIds.Count -eq 0) { return $true }
    foreach ($id in $AppIds) { if ($Text -like "*$id*") { return $true } }
    return $false
}

if (-not (Test-Path -Path $Root)) {
    Write-Output 'No Win32 app state found on this device. Nothing to do.'
    exit 0
}

# One subkey per user SID-like GUID; 00000000-0000-0000-0000-000000000000 is device context and is included on purpose.
$contexts = Get-ChildItem -Path $Root | Where-Object { $_.PSChildName -like '*-*-*-*-*' }
foreach ($ctx in $contexts) {
    # App state keys are named <AppId>_<revision>
    Get-ChildItem -Path $ctx.PSPath | Where-Object { $_.PSChildName -ne 'GRS' -and (Test-AppMatch $_.PSChildName) } |
        ForEach-Object { Remove-ImeKey -Path $_.PSPath }

    # Global Retry Schedule: entries whose value names reference the app stop it being retried
    $grsPath = Join-Path $ctx.PSPath 'GRS'
    if (Test-Path -Path $grsPath) {
        foreach ($grs in Get-ChildItem -Path $grsPath) {
            $names = @($grs.GetValueNames() | Where-Object { $_ })
            if ($names.Count -and ($names | Where-Object { Test-AppMatch $_ })) {
                Remove-ImeKey -Path $grs.PSPath
            }
        }
    }
}
`;
      if (c.restart) s += `
if (-not $DryRun) {
    Restart-Service -Name IntuneManagementExtension -Force
    Write-Output 'Restarted Intune Management Extension. Apps will redeploy on the next check-in.'
}
`;
      s += '\nexit 0\n';
      return [{ name: 'Invoke-Win32AppRedeploy.ps1', code: s }];
    }
  });

  /* ---------------- 8. Edge Profile Reset ---------------- */
  scripts.push({
    id: 'edge-reset',
    category: 'ops',
    title: 'Edge Profile Reset',
    problem: 'A corrupted Edge profile traps the user in a sign-in loop, breaking sync and single sign-on.',
    pitch: 'Fixes the "can’t sign in to Edge" loop by resetting the profile cleanly, with an opt-in escalation to a full system reinstall.',
    story: 'A corrupted Edge profile blocks sign-in, which breaks sync and SSO for that user. The safe default backs the profile up and starts fresh. The heavier options are there for the rare device that needs a full rebuild.',
    highlights: [
      'Backs up the profile rather than deleting it, unless you choose otherwise',
      'Clears the per-user registry leftovers that keep the sign-in loop going',
      'Escalation steps are opt-in, clearly separated, and admin-checked'
    ],
    tags: ['Edge', 'Profiles', 'SSO'],
    runs: 'The affected user (profile reset); administrator (escalation steps)',
    fields: [
      { id: 'profile', group: 'Profile', label: 'Current user’s profile', type: 'select', default: 'backup', options: [['backup', 'Back up and reset'], ['delete', 'Delete and reset'], ['none', 'Leave it alone']] },
      { id: 'hkcu', group: 'Profile', label: 'Clear per-user Edge sign-in registry keys', type: 'checkbox', default: true },
      { id: 'allUsers', group: 'Escalation (admin)', label: 'Delete Edge data for ALL users on the device', type: 'checkbox', default: false, danger: true },
      { id: 'uninstall', group: 'Escalation (admin)', label: 'Uninstall the system-level Edge', type: 'checkbox', default: false, danger: true },
      { id: 'block', group: 'Escalation (admin)', label: 'Stop Edge Update reinstalling Edge', type: 'checkbox', default: false, danger: true, showIf: c => c.uninstall, help: 'Only if Edge will be redeployed another way. Otherwise the device is left with no Edge.' }
    ],
    validate: c => (c.profile !== 'none' || c.hkcu || c.allUsers || c.uninstall) ? null : 'Pick at least one action.',
    notes(c) {
      const n = [];
      if ((c.profile !== 'none' || c.hkcu) && (c.allUsers || c.uninstall)) n.push('This mixes user-context and admin steps. Run it elevated as the affected user, or split it into two scripts.');
      if (c.block) n.push('Blocking Edge Update means Edge stays uninstalled until you remove that policy.');
      return n;
    },
    generate(c) {
      const admin = c.allUsers || c.uninstall;
      let s = header({ title: 'Edge Profile Reset', desc: ['Resets Microsoft Edge so it starts fresh and shows the sign-in flow again.'], runAs: admin ? 'Elevated, as the affected user' : 'The affected user (no admin needed)', deploy: 'Run locally, or as an Intune platform script in user context' });
      s += `$ErrorActionPreference = 'Stop'\n\nWrite-Output 'Closing Microsoft Edge...'\nGet-Process -Name msedge, msedgewebview2 -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue\nStart-Sleep -Seconds 3\n\n`;
      if (c.profile !== 'none') {
        s += `$userData = Join-Path $env:LOCALAPPDATA 'Microsoft\\Edge\\User Data'\nif (Test-Path -Path $userData) {\n    try {\n`;
        s += c.profile === 'backup'
          ? `        $backup = "User Data.bak-$(Get-Date -Format 'yyyyMMdd-HHmmss')"\n        Rename-Item -Path $userData -NewName $backup\n        Write-Output "Profile backed up to $(Join-Path (Split-Path $userData) $backup)"\n`
          : `        Remove-Item -Path $userData -Recurse -Force\n        Write-Output 'Profile deleted.'\n`;
        s += `    }\n    catch {\n        Write-Error "Could not reset the profile (a file is still locked). Restart and run again before opening Edge. $($_.Exception.Message)"\n        exit 1\n    }\n}\nelse { Write-Output 'No Edge profile found for this user.' }\n\n`;
      }
      if (c.hkcu) s += `foreach ($key in @('HKCU:\\Software\\Microsoft\\Edge\\BLBeacon', 'HKCU:\\Software\\Microsoft\\Edge\\PreferenceMACs')) {\n    if (Test-Path -Path $key) { Remove-Item -Path $key -Recurse -Force -ErrorAction SilentlyContinue }\n}\nWrite-Output 'Cleared per-user Edge sign-in keys.'\n\n`;
      if (admin) {
        s += `# ---- Escalation: needs administrator rights ----
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Error 'The remaining steps need an elevated session.'
    exit 1
}

`;
        if (c.uninstall) {
          s += `$setup = Get-ChildItem -Path "\${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\*\\Installer\\setup.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
if ($setup) {
    Start-Process -FilePath $setup.FullName -ArgumentList '--uninstall --system-level --verbose-logging --force-uninstall' -Wait
    Write-Output 'Edge uninstalled.'
}
else { Write-Output 'Edge setup.exe not found. It may already be removed, or installed per user.' }

`;
          if (c.block) s += `# Stops Edge Update reinstalling the Stable channel. Remove this value to allow Edge back.
$policy = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\EdgeUpdate'
New-Item -Path $policy -Force | Out-Null
New-ItemProperty -Path $policy -Name 'Install{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062}' -Value 0 -PropertyType DWord -Force | Out-Null
Write-Output 'Edge Update reinstall blocked.'

`;
        }
        if (c.allUsers) s += `Remove-Item -Path "$env:SystemDrive\\Users\\*\\AppData\\Local\\Microsoft\\Edge" -Recurse -Force -ErrorAction SilentlyContinue\nWrite-Output 'Removed Edge data for all users.'\n\n`;
      }
      s += "Write-Output 'Done. Open Edge and sign in with the same account Windows uses, then check edge://policy.'\nexit 0\n";
      return [{ name: 'Reset-EdgeProfile.ps1', code: s }];
    }
  });

  /* ---------------- 9. Remote Lock ---------------- */
  scripts.push({
    id: 'remote-lock',
    category: 'security',
    title: 'Remote Lock & Unlock',
    problem: 'A device has gone missing. Wiping it is overkill when it’s probably just misplaced.',
    pitch: 'A lost-device lock that doesn’t wipe anything. It disables every sign-in method, puts recovery instructions on the login screen, and reverses cleanly from Intune.',
    story: 'A wipe is overkill for a device that’s probably in a drawer somewhere, and Windows has no native "lock and show a message" for Entra-joined PCs. This uses two Remediations pairs: assign the lock to a device group to lock it, then the unlock pair to restore it. Data stays intact.',
    highlights: [
      'Excludes every credential provider installed on the device, so no one can sign in',
      'Shows your recovery message on the sign-in screen as a legal notice',
      'Signs out anyone already logged in, or refreshes the lock screen if no one is',
      'Four scripts: lock and unlock, each a detection + remediation pair'
    ],
    tags: ['Remediations', 'Lost device', 'Registry'],
    runs: 'SYSTEM via Intune Remediations',
    fields: [
      { id: 'title', group: 'Login screen', label: 'Title', type: 'text', default: 'Device locked', max: 80 },
      { id: 'message', group: 'Login screen', label: 'Message', type: 'textarea', default: 'This device has been locked by IT. If you found it, please return it to the IT office or contact the service desk.', max: 600, help: 'Shown to whoever finds the device. Use a service-desk contact, not a personal one.' },
      { id: 'signOut', group: 'Behaviour', label: 'Sign out anyone currently signed in', type: 'checkbox', default: true },
      { id: 'unlock', group: 'Behaviour', label: 'Generate the unlock pair too', type: 'checkbox', default: true }
    ],
    notes: () => ['Excluding every credential provider locks out local admins too. Recovery is the unlock remediation, so test the full lock → unlock cycle on a spare device first.'],
    validate: c => c.title.trim() && c.message.trim() ? null : 'Both a title and a message are needed.',
    generate(c) {
      const msg = c.message.replace(/\s*[\r\n]+\s*/g, ' ').trim();
      const common = `$RegPath = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'\n`;
      const desired = `$Providers = (Get-ChildItem -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Authentication\\Credential Providers').PSChildName -join ','
$Desired = [ordered]@{
    LegalNoticeCaption          = ${sq(c.title)}
    LegalNoticeText             = ${sq(msg)}
    ExcludedCredentialProviders = $Providers
}
`;
      const H = (t, d, role) => header({ title: 'Remote Lock: ' + t, desc: d, runAs: 'SYSTEM', deploy: `Remediations ${role} script` });
      const files = [];

      files.push({ name: 'Lock-Detect.ps1', code: H('lock detection', ['Exit 1 (needs remediation) until the device is fully locked.'], 'detection') + common + desired + `
foreach ($name in $Desired.Keys) {
    $current = (Get-ItemProperty -Path $RegPath -Name $name -ErrorAction SilentlyContinue).$name
    if ($current -ne $Desired[$name]) {
        Write-Output "Not locked: $name differs."
        exit 1
    }
}
Write-Output 'Device is locked.'
exit 0
` });

      files.push({ name: 'Lock-Remediate.ps1', code: H('lock remediation', ['Blocks every sign-in method and shows the recovery message on the sign-in screen.'], 'remediation') + common + desired + `
foreach ($name in $Desired.Keys) {
    Set-ItemProperty -Path $RegPath -Name $name -Value $Desired[$name]
    Write-Output "Set $name"
}

if ((Get-CimInstance -ClassName Win32_ComputerSystem).UserName) {
${c.signOut ? "    # Flags 4 = forced log off\n    Get-CimInstance -ClassName Win32_OperatingSystem | Invoke-CimMethod -MethodName Win32ShutdownTracker -Arguments @{ Flags = [int]4; Comment = 'Device locked by IT' } | Out-Null\n    Write-Output 'Signed out the current user.'" : "    Write-Output 'A user is signed in. The lock applies at their next sign-in.'"}
}
else {
    Stop-Process -Name LogonUI -Force -ErrorAction SilentlyContinue
    Write-Output 'Refreshed the sign-in screen.'
}
exit 0
` });

      if (c.unlock) {
        const names = "$Names = @('LegalNoticeCaption', 'LegalNoticeText', 'ExcludedCredentialProviders')\n";
        files.push({ name: 'Unlock-Detect.ps1', code: H('unlock detection', ['Exit 1 (needs remediation) while any lock setting is still present.'], 'detection') + common + names + `
foreach ($name in $Names) {
    $current = (Get-ItemProperty -Path $RegPath -Name $name -ErrorAction SilentlyContinue).$name
    if ($current) {
        Write-Output "Still locked: $name is set."
        exit 1
    }
}
Write-Output 'Device is unlocked.'
exit 0
` });
        files.push({ name: 'Unlock-Remediate.ps1', code: H('unlock remediation', ['Removes the lock and restores normal sign-in.'], 'remediation') + common + names + `
foreach ($name in $Names) {
    Remove-ItemProperty -Path $RegPath -Name $name -ErrorAction SilentlyContinue
    Write-Output "Cleared $name"
}
Stop-Process -Name LogonUI -Force -ErrorAction SilentlyContinue
Write-Output 'Device unlocked.'
exit 0
` });
      }
      return files;
    }
  });

  /* ---------------- 10. Device Health Report ---------------- */
  const SECTIONS = [
    ['sDevice', 'Hardware (model, serial, BIOS, CPU, RAM)'],
    ['sWindows', 'Windows edition and build'],
    ['sUptime', 'Uptime and last restart'],
    ['sReboot', 'Pending reboot reasons'],
    ['sUser', 'Signed-in user'],
    ['sIdentity', 'Entra ID / domain join'],
    ['sUpdate', 'Latest installed update'],
    ['sIntune', 'Intune enrolment and IME activity'],
    ['sNetwork', 'Active network adapters']
  ];
  scripts.push({
    id: 'device-report',
    category: 'reporting',
    title: 'Device Health Report',
    problem: 'Triaging one device meant checking half a dozen places before I could even start.',
    pitch: 'Collects the data points I actually need to triage a device in one pass: uptime, pending reboot, Entra join, Intune enrolment, IME activity, latest update and network.',
    story: 'My production version upserts one row per serial number into a SharePoint workbook through Microsoft Graph. It uses certificate-based app auth with a permission scoped to that single file (Files.SelectedOperations.Selected), so the app can’t see anything else and no password lives in the script. This template keeps the collection logic and writes locally.',
    highlights: [
      'Prints a one-line summary that shows up straight in the Intune Remediations output column',
      'CSV (append for history, or overwrite) or JSON output',
      'Flags long uptime and gives a pending-reboot reason, not just yes or no',
      'Pick only the sections you need'
    ],
    tags: ['Reporting', 'Remediations', 'CIM', 'Graph-ready'],
    runs: 'SYSTEM via Intune Remediations, or locally',
    fields: [
      ...SECTIONS.map(([id, label]) => ({ id, group: 'Collect', label, type: 'checkbox', default: id !== 'sNetwork' })),
      { id: 'uptimeDays', group: 'Collect', label: 'Flag uptime longer than (days)', type: 'number', default: 30, min: 1, max: 365, showIf: c => c.sUptime },
      { id: 'format', group: 'Output', label: 'Write to', type: 'select', default: 'csv-append', options: [['csv-append', 'CSV, appending a row per run'], ['csv', 'CSV, overwriting'], ['json', 'JSON'], ['none', 'Console only']] },
      { id: 'outDir', group: 'Output', label: 'Folder', type: 'text', default: DEFAULT_ROOT + '\\Reports', pattern: 'winPath', showIf: c => c.format !== 'none' }
    ],
    validate: c => SECTIONS.some(([id]) => c[id]) ? null : 'Pick at least one section.',
    generate(c) {
      let s = header({ title: 'Device Health Report', desc: ['Collects device, Windows, identity and Intune health data for triage.', 'Writes a one-line summary to stdout for the Intune Remediations console.'], runAs: 'SYSTEM, or an elevated administrator', deploy: 'Remediations detection script (output only), or run locally' });
      s += `$ErrorActionPreference = 'SilentlyContinue'
$Report = [ordered]@{}

function Add-Result {
    param([string] $Category, [string] $Name, $Value)
    if ($null -eq $Value -or "$Value" -eq '') { $Value = 'N/A' }
    $script:Report["[$Category] $Name"] = $Value
}

`;
      const needsCs = c.sDevice || c.sUser;
      const needsOs = c.sWindows || c.sUptime;
      if (needsCs) s += '$cs   = Get-CimInstance -ClassName Win32_ComputerSystem\n';
      if (needsOs) s += '$os   = Get-CimInstance -ClassName Win32_OperatingSystem\n';
      if (c.sDevice) s += '$bios = Get-CimInstance -ClassName Win32_BIOS\n$cpu  = Get-CimInstance -ClassName Win32_Processor | Select-Object -First 1\n';
      s += '\n';
      if (c.sDevice) s += `# Hardware
Add-Result 'Device' 'Computer Name'      $env:COMPUTERNAME
Add-Result 'Device' 'Manufacturer'       $cs.Manufacturer
Add-Result 'Device' 'Model'              $cs.Model
Add-Result 'Device' 'Serial Number'      $bios.SerialNumber
Add-Result 'Device' 'BIOS Version'       $bios.SMBIOSBIOSVersion
Add-Result 'Device' 'CPU'                $cpu.Name
Add-Result 'Device' 'RAM (GB)'           ([math]::Round($cs.TotalPhysicalMemory / 1GB, 1))

`;
      if (c.sWindows) s += `# Windows
Add-Result 'Windows' 'Edition' $os.Caption
Add-Result 'Windows' 'Build'   "$($os.Version) ($($os.BuildNumber))"

`;
      if (c.sUptime) s += `# Uptime
$uptime = (Get-Date) - $os.LastBootUpTime
Add-Result 'Restart' 'Last Restart' $os.LastBootUpTime.ToString('yyyy-MM-dd HH:mm')
Add-Result 'Restart' 'Uptime' ('{0}d {1}h {2}m' -f [math]::Floor($uptime.TotalDays), $uptime.Hours, $uptime.Minutes)
Add-Result 'Restart' 'Long Uptime' ($(if ($uptime.TotalDays -ge ${c.uptimeDays}) { 'YES (over ${c.uptimeDays} days)' } else { 'No' }))

`;
      if (c.sReboot) s += `# Pending reboot, with the reason
$reasons = @()
if (Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending') { $reasons += 'Component Based Servicing' }
if (Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired') { $reasons += 'Windows Update' }
if (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager' -Name PendingFileRenameOperations) { $reasons += 'Pending File Rename' }
Add-Result 'Restart' 'Pending Reboot' ($(if ($reasons) { 'YES: ' + ($reasons -join ', ') } else { 'No' }))

`;
      if (c.sUser) s += `# Signed-in user
Add-Result 'User' 'Signed-in User' $cs.UserName

`;
      if (c.sIdentity) s += `# Entra ID / domain join
$dsreg = dsregcmd.exe /status | Out-String
foreach ($state in 'AzureAdJoined', 'DomainJoined', 'WorkplaceJoined') {
    Add-Result 'Identity' $state ($(if ($dsreg -match "$state\\s*:\\s*YES") { 'Yes' } else { 'No' }))
}

`;
      if (c.sUpdate) s += `# Latest installed update
$kb = Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 1
Add-Result 'Windows Update' 'Latest KB'   $kb.HotFixID
Add-Result 'Windows Update' 'Installed On' $(if ($kb.InstalledOn) { $kb.InstalledOn.ToString('yyyy-MM-dd') })

`;
      if (c.sIntune) s += `# Intune enrolment
foreach ($e in Get-ChildItem -Path 'HKLM:\\SOFTWARE\\Microsoft\\Enrollments') {
    $p = Get-ItemProperty -Path $e.PSPath
    if ($p.ProviderID -eq 'MS DM Server' -or $p.DiscoveryServiceFullURL -match 'manage\\.microsoft\\.com') {
        Add-Result 'Intune' 'Enrollment ID' $e.PSChildName
        Add-Result 'Intune' 'Enrollment UPN' $p.UPN
        break
    }
}
Add-Result 'Intune' 'IME Version' (Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\IntuneManagementExtension').Version
$imeLog = Get-ChildItem -Path "$env:ProgramData\\Microsoft\\IntuneManagementExtension\\Logs" -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
Add-Result 'Intune' 'Last IME Activity' $(if ($imeLog) { $imeLog.LastWriteTime.ToString('yyyy-MM-dd HH:mm') })

`;
      if (c.sNetwork) s += `# Active network adapters
foreach ($a in Get-NetIPConfiguration | Where-Object { $_.NetAdapter.Status -eq 'Up' }) {
    Add-Result 'Network' "$($a.InterfaceAlias) IPv4" ($a.IPv4Address.IPAddress -join ', ')
    Add-Result 'Network' "$($a.InterfaceAlias) MAC"  $a.NetAdapter.MacAddress
    Add-Result 'Network' "$($a.InterfaceAlias) DNS"  ($a.DnsServer.ServerAddresses -join ', ')
}

`;
      s += "Add-Result 'Report' 'Collected At' (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')\n\n";
      if (c.format !== 'none') {
        const ext = c.format === 'json' ? 'json' : 'csv';
        s += `# Output\n$OutDir = ${sq(c.outDir)}\nif (-not (Test-Path -Path $OutDir)) { New-Item -Path $OutDir -ItemType Directory -Force | Out-Null }\n$OutFile = Join-Path $OutDir "$env:COMPUTERNAME-device-report.${ext}"\n`;
        if (c.format === 'json') s += '$Report | ConvertTo-Json | Set-Content -Path $OutFile -Encoding UTF8\n';
        else if (c.format === 'csv') s += '[pscustomobject]$Report | Export-Csv -Path $OutFile -NoTypeInformation -Encoding UTF8 -Force\n';
        else s += '[pscustomobject]$Report | Export-Csv -Path $OutFile -NoTypeInformation -Encoding UTF8 -Append -Force\n';
        s += '\n';
      } else {
        s += '[pscustomobject]$Report | Format-List | Out-String | Write-Output\n\n';
      }
      s += `# One-line summary: this is what appears in the Intune Remediations output column
$keys = '[Restart] Uptime', '[Restart] Pending Reboot', '[Windows Update] Latest KB', '[Identity] AzureAdJoined', '[Intune] Last IME Activity'
$summary = foreach ($k in $keys) { if ($Report.Contains($k)) { '{0}={1}' -f ($k -replace '^\\[[^\\]]+\\] ', ''), $Report[$k] } }
Write-Output ("$env:COMPUTERNAME | " + ($summary -join ' | '))
exit 0
`;
      return [{ name: 'Get-DeviceHealthReport.ps1', code: s }];
    }
  });

  /* ------------------------------------------------------------------ */
  /* Normalise + run                                                     */
  /* ------------------------------------------------------------------ */

  function defaults(script) {
    const c = {};
    script.fields.forEach(f => { c[f.id] = f.default; });
    return c;
  }

  /** Coerces raw values (from the form or a share link) to valid, typed config. Returns { cfg, errors }. */
  function normalize(script, raw) {
    const cfg = {}, errors = {};
    for (const f of script.fields) {
      let v = raw && Object.prototype.hasOwnProperty.call(raw, f.id) ? raw[f.id] : f.default;
      if (f.type === 'checkbox') v = v === true || v === 'true' || v === '1' || v === 1;
      else if (f.type === 'number') {
        v = Number(v);
        if (!Number.isFinite(v)) v = f.default;
        v = Math.round(Math.min(Math.max(v, f.min ?? -Infinity), f.max ?? Infinity));
      } else if (f.type === 'select') {
        if (!f.options.some(o => o[0] === v)) v = f.default;
      } else {
        v = String(v ?? '');
        if (f.type === 'text') v = v.replace(/[\r\n]+/g, ' ').trim();
        if (f.type === 'textarea') v = v.replace(/\r\n?/g, '\n').trim();
        if (f.type === 'code') v = v.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
        const max = f.max || (f.type === 'code' ? 20000 : f.type === 'textarea' ? 2000 : 260);
        if (v.length > max) { v = v.slice(0, max); errors[f.id] = `Trimmed to ${max} characters.`; }
        const p = f.pattern && PATTERNS[f.pattern];
        if (p && v && !p.re.test(v)) errors[f.id] = p.msg;
        if (f.pattern && f.pattern !== 'plain' && f.pattern !== 'wildcard' && !v) errors[f.id] = 'Required.';
        if (f.pattern === 'winPath') v = v.replace(/\\+$/, '');
        const secret = findSecret(v);
        if (secret) errors[f.id] = `This looks like ${secret}. Scripts from this site never contain credentials, so remove it.`;
      }
      cfg[f.id] = v;
    }
    return { cfg, errors };
  }

  /** Returns { files, errors, error, notes }. Hidden fields are ignored for errors. */
  function run(script, raw) {
    const { cfg, errors } = normalize(script, raw);
    const visibleErrors = {};
    for (const f of script.fields) if (errors[f.id] && (!f.showIf || f.showIf(cfg))) visibleErrors[f.id] = errors[f.id];
    const blocking = Object.entries(visibleErrors).filter(([, m]) => !/^Trimmed/.test(m));
    const error = blocking.length ? 'Fix the highlighted fields to generate the script.' : (script.validate ? script.validate(cfg) : null);
    const notes = script.notes ? script.notes(cfg) : [];
    if (error) return { cfg, files: [], errors: visibleErrors, error, notes };
    const files = script.generate(cfg);
    // Belt and braces: never hand out anything that looks like a credential.
    for (const f of files) {
      const hit = findSecret(f.code);
      if (hit) return { cfg, files: [], errors: visibleErrors, error: `Generation stopped: the output contains ${hit}.`, notes };
    }
    return { cfg, files, errors: visibleErrors, error: null, notes };
  }

  root.PSToolkit = { categories, scripts, defaults, normalize, run, findSecret };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PSToolkit;
})(typeof globalThis !== 'undefined' ? globalThis : this);
