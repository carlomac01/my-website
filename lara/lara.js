/* L.A.R.A showcase: the studio mock, both app versions with sample data, and the portal wipe back to the main site.
   Every person, device and repair below is made up. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- Power Fx highlighting ---------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const TOKEN = /(\/\/[^\n]*)|("(?:[^"]|"")*")|(\b\d+(?:\.\d+)?\b)|(\b(?:SortOrder|ScreenTransition|NotificationType|TimeUnit)\.[A-Za-z]+)|(\b(?:true|false|Self|Parent|ThisItem|FirstError)\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()/g;
  function highlight(src) {
    let out = '', last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? 'cm' : m[2] ? 'str' : m[3] ? 'num' : m[4] ? 'id' : m[5] ? 'kw' : 'fn';
      out += '<span class="tk-' + cls + '">' + esc(m[0]) + '</span>';
      last = TOKEN.lastIndex;
    }
    return out + esc(src.slice(last));
  }
  $$('code.pfx').forEach(c => { c.innerHTML = highlight(c.textContent); });

  /* =====================================================================
     Sample data
     ===================================================================== */
  const TODAY = new Date();
  const dateAgo = n => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };
  const fmt = d => d.toLocaleDateString('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const lc = s => String(s || '').toLowerCase();
  const starts = (v, q) => lc(v).startsWith(lc(q));

  const person = (first, last, user, extra) => Object.assign({ first, last, user, status: 'Active', name: first + ' ' + last }, extra);
  const STUDENTS = [
    person('Alex', 'Parker', 'aparker', { cat: 'Year 7', house: 'Red' }),
    person('Mia', 'Chen', 'mchen', { cat: 'Year 7', house: 'Blue' }),
    person('Noah', 'Patel', 'npatel', { cat: 'Year 8', house: 'Green' }),
    person('Ruby', 'Walsh', 'rwalsh', { cat: 'Year 8', house: 'Yellow' }),
    person('Leo', 'Nguyen', 'lnguyen', { cat: 'Year 9', house: 'Red' }),
    person('Isla', 'Brooks', 'ibrooks', { cat: 'Year 9', house: 'Blue' }),
    person('Ethan', 'Rossi', 'erossi', { cat: 'Year 10', house: 'Green' }),
    person('Zara', 'Hughes', 'zhughes', { cat: 'Year 10', house: 'Yellow' }),
    person('Oscar', 'Lim', 'olim', { cat: 'Year 11', house: 'Red' }),
    person('Chloe', 'Martin', 'cmartin', { cat: 'Year 12', house: 'Blue' })
  ];
  const STAFF = [
    person('Sam', 'Taylor', 'staylor', { cat: 'Teacher' }),
    person('Priya', 'Shah', 'pshah', { cat: 'Teacher' }),
    person('Dan', 'Morgan', 'dmorgan', { cat: 'Administration' }),
    person('Kate', 'Ellis', 'kellis', { cat: 'Learning support' }),
    person('Tom', 'Reid', 'treid', { cat: 'IT' })
  ];
  const OTHER = [
    person('Library', 'Kiosk', 'library.kiosk', { cat: 'Kiosk' }),
    person('Exam', 'Room', 'exam.room', { cat: 'Exams' }),
    person('Front', 'Desk', 'front.desk', { cat: 'Shared' }),
    person('Sport', 'Display', 'sport.display', { cat: 'Display' })
  ];
  const REGISTERS = { student: STUDENTS, staff: STAFF, other: OTHER };

  // Loan devices. status: in = Checked In, out = Checked Out, na = anything else
  const STOCK = 'IT Stock - COW';
  const dev = (name, serial, status, to, year, days) => ({ name, serial, status, to: to || STOCK, year: year || '', days });
  const DEVICES = [
    dev('Loan Laptop 1', 'LT-0F3K-2201', 'in', '', '', 6),
    dev('Loan Laptop 2', 'LT-0F3K-2202', 'in', '', '', 2),
    dev('Loan Laptop 3', 'LT-0F3K-2203', 'in', '', '', 11),
    dev('Loan Laptop 4', 'LT-0F3K-2204', 'out', 'Ethan Rossi', 'Year 10', 16),
    dev('Loan Laptop 5', 'LT-0F3K-2205', 'in', '', '', 1),
    dev('Loan Laptop 6', 'LT-0F3K-2206', 'out', 'Leo Nguyen', 'Year 9', 9),
    dev('Loan Laptop 7', 'LT-0F3K-2207', 'out', 'Oscar Lim', 'Year 11', 5),
    dev('Loan Laptop 8', 'LT-0F3K-2208', 'in', '', '', 20),
    dev('Loan Laptop 9', 'LT-0F3K-2209', 'out', 'Noah Patel', 'Year 8', 41),
    dev('Loan Laptop 10', 'LT-0F3K-2210', 'out', 'Isla Brooks', 'Year 9', 3),
    dev('Loan Laptop 11', 'LT-0F3K-2211', 'out', 'Sam Taylor', '', 12),
    dev('Loan Laptop 12', 'LT-0F3K-2212', 'in', '', '', 4),
    dev('Loan Laptop 13', 'LT-0F3K-2213', 'in', '', '', 8),
    dev('Loan Laptop 14', 'LT-0F3K-2214', 'na', 'Sent for repair', '', 6),
    dev('Loan iPad 1', 'IP-7HQ2-0101', 'out', 'Mia Chen', 'Year 7', 23),
    dev('Loan iPad 2', 'IP-7HQ2-0102', 'in', '', '', 3),
    dev('Loan iPad 3', 'IP-7HQ2-0103', 'in', '', '', 9),
    dev('Loan iPad 4', 'IP-7HQ2-0104', 'out', 'Alex Parker', 'Year 7', 8),
    dev('Loan iPad 5', 'IP-7HQ2-0105', 'out', 'Ruby Walsh', 'Year 8', 1),
    dev('Loan iPad 6', 'IP-7HQ2-0106', 'in', '', '', 15),
    dev('Loan Charger 4', 'CH-USBC-0004', 'in', '', '', 30)
  ];
  const STATUS_TEXT = { in: 'Checked In', out: 'Checked Out', na: 'N/A' };
  const devType = d => /iPad/.test(d.name) ? 'iPad' : /Laptop/.test(d.name) ? 'Laptop' : 'Other';
  const loanMatch = (d, q) => !q || starts(d.name, q) || starts(d.to, q) ||
    (/^\d+$/.test(q.trim()) && (d.name === 'Loan Laptop ' + q.trim() || d.name === 'Loan iPad ' + q.trim()));
  const bySerial = (a, b) => a.serial.localeCompare(b.serial);
  const byName = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true });

  // The asset register
  const asset = (id, type, brand, model, serial, to, role, cat, audit, notes) => ({ id, type, brand, model, serial, to, role, cat, audit, notes: notes || '' });
  const ASSETS = [
    asset('A10482', 'Laptop', 'Microsoft', 'Surface Laptop 5', '0F3K9-2210', 'ICT STOCK STUDENT', 'Stock', '', 0, 'Previous Owner: Hannah Ward;'),
    asset('A10518', 'Laptop', 'Microsoft', 'Surface Laptop 5', '0F3K9-3381', 'Mia Chen', 'Student', 'Year 7', 12),
    asset('A10519', 'Laptop', 'Microsoft', 'Surface Laptop 5', '0F3K9-3382', 'Alex Parker', 'Student', 'Year 7', 12),
    asset('A10377', 'Laptop', 'Microsoft', 'Surface Laptop Go 3', '1H7Q2-0712', 'Ruby Walsh', 'Student', 'Year 8', 75),
    asset('A10378', 'Laptop', 'Microsoft', 'Surface Laptop Go 3', '1H7Q2-0713', 'Noah Patel', 'Student', 'Year 8', 75, 'Previous Owner: Ava Kerr;'),
    asset('A10311', 'Laptop', 'Microsoft', 'Surface Laptop Go 3', '1H7Q2-0931', 'Leo Nguyen', 'Student', 'Year 9', 40),
    asset('A10220', 'Laptop', 'Microsoft', 'Surface Laptop Go 3', '1H7Q2-0455', 'Ethan Rossi', 'Student', 'Year 10', 120),
    asset('A20114', 'iPad', 'Apple', 'iPad (10th generation)', 'DMQX4-1140', 'Ethan Rossi', 'Student', 'Year 10', 200),
    asset('A10091', 'Laptop', 'Microsoft', 'Surface Laptop Go 2', '2B8R1-0091', 'Oscar Lim', 'Student', 'Year 11', null),
    asset('A10175', 'Laptop', 'Lenovo', 'ThinkPad L13', 'PF3QZ-1175', 'Sam Taylor', 'Staff', 'Teacher', 60),
    asset('A20102', 'iPad', 'Apple', 'iPad Air', 'DMQX4-1102', 'Sam Taylor', 'Staff', 'Teacher', 300),
    asset('A10402', 'Laptop', 'Microsoft', 'Surface Laptop 5', '0F3K9-1402', 'Priya Shah', 'Staff', 'Teacher', 30),
    asset('A30001', 'Desktop', 'Dell', 'OptiPlex 7010', 'D7010-0001', 'Library Kiosk', 'Utility', 'Kiosk', 420),
    asset('A20150', 'iPad', 'Apple', 'iPad (9th generation)', 'DMQX4-1150', 'ICT STOCK STAFF', 'Stock', '', 5),
    asset('A10090', 'Laptop', 'Microsoft', 'Surface Laptop Go 2', '2B8R1-0090', 'ICT STOCK STUDENT', 'Stock', '', null, 'Missing - not returned at the end of the year;'),
    asset('A10133', 'Laptop', 'Microsoft', 'Surface Laptop Go 2', '2B8R1-0133', '', 'Unknown', '', 500, 'Missing;')
  ];
  const auditText = a => a.audit === null ? 'Never or unreadable' : a.audit === 0 ? 'Today' : fmt(dateAgo(a.audit));
  const auditBadge = a => a.audit === null ? '<em class="badge bad">Never audited</em>' :
    a.audit <= 90 ? '<em class="badge ok">Audited</em>' : '<em class="badge warn">Audit due</em>';
  const isMissing = a => /missing/i.test(a.notes);
  const isPerson = a => a.role === 'Student' || a.role === 'Staff';
  const assetMatch = (a, q, withNotes) => !q || [a.serial, a.id, a.to, a.model].concat(withNotes ? [a.notes] : []).some(v => lc(v).includes(lc(q.trim())));

  // The repair log, mapped onto the seven-stage workflow (RepStage)
  const STEPS = ['Parent contact pending', 'Parent contacted', 'Sent for repair', 'Repair complete', 'Invoice sent', 'Invoice paid', 'Returned to the student'];
  const STATUS = ['Parent Contact Pending', 'Parent Contacted', 'Sent for Repair', 'Repair Complete / Awaiting Invoice', 'Invoice Sent', 'Invoice Paid', 'Complete'];
  const STEP_NOTE = ['', 'Parent contact', 'Sent for repair', 'Back from repair', 'Invoice sent', 'Payment', 'Returned to student'];
  const BADGE = [['warn', 'Parent contact pending'], ['warn', 'Parent contacted'], ['info', 'Sent for repair'], ['info', 'Repair complete'], ['warn', 'Awaiting payment'], ['ok', 'Invoice paid'], ['ok', 'Complete']];
  const badgeFor = st => '<em class="badge ' + BADGE[st - 1][0] + '">' + BADGE[st - 1][1] + '</em>';
  const rep = (id, fault, device, serial, who, year, stage, quote, enteredAgo, notes) => ({ id, fault, device, serial, who, year, stage, quote, entered: fmt(dateAgo(enteredAgo)), notes });
  const REPAIRS = [
    rep(118, 'Cracked screen', 'Surface Laptop Go 3', '1H7Q2-0877', 'Leo Nguyen', 'Year 9', 3, '$185', 7, ['Parent contact ' + fmt(dateAgo(6)) + ' - quote approved', 'Sent for repair ' + fmt(dateAgo(5))]),
    rep(117, 'Keyboard fault', 'Surface Laptop 5', '0F3K9-3381', 'Mia Chen', 'Year 7', 5, '$140', 19, ['Parent contact ' + fmt(dateAgo(18)), 'Sent for repair ' + fmt(dateAgo(16)), 'Back from repair ' + fmt(dateAgo(9)), 'Invoice INV-2291 sent ' + fmt(dateAgo(8))]),
    rep(116, 'Won’t charge', 'Surface Laptop Go 3', '1H7Q2-0455', 'Ethan Rossi', 'Year 10', 7, '$0 (warranty)', 26, ['Warranty claim', 'Returned to student ' + fmt(dateAgo(12))]),
    rep(115, 'Liquid damage', 'Surface Laptop Go 3', '1H7Q2-0712', 'Ruby Walsh', 'Year 8', 7, '$320', 34, ['Invoice INV-2270 sent ' + fmt(dateAgo(24)), 'Payment ' + fmt(dateAgo(20)), 'Returned to student ' + fmt(dateAgo(19))]),
    rep(114, 'Hinge broken', 'Surface Laptop Go 2', '2B8R1-0091', 'Oscar Lim', 'Year 11', 6, '$95', 30, ['Invoice INV-2281 sent ' + fmt(dateAgo(15)), 'Payment ' + fmt(dateAgo(3))]),
    rep(113, 'Battery swelling', 'Surface Laptop Go 3', '1H7Q2-0713', 'Noah Patel', 'Year 8', 1, '', 2, []),
    rep(112, 'Trackpad not clicking', 'Surface Laptop 5', '0F3K9-3382', 'Alex Parker', 'Year 7', 2, '$110', 5, ['Parent contact ' + fmt(dateAgo(4))]),
    rep(111, 'Cracked screen', 'Surface Laptop Go 3', '1H7Q2-0931', 'Isla Brooks', 'Year 9', 4, '$185', 15, ['Parent contact ' + fmt(dateAgo(14)), 'Sent for repair ' + fmt(dateAgo(12)), 'Back from repair ' + fmt(dateAgo(2))]),
    rep(110, 'Dead pixels', 'Surface Laptop 5', '0F3K9-0110', 'Chloe Martin', 'Year 12', 7, '$0 (warranty)', 40, ['Warranty claim', 'Returned to student ' + fmt(dateAgo(28))])
  ];

  // Account forms (all switched off in the shipped app)
  const FORMS = {
    se: { title: 'Student Entry', table: 'STUDENT_ACCOUNTS', name: 'StudentEntry_EditScreen', entry: true, student: true,
      checks: ['New Profile', 'Sync AD', 'User Spreadsheet', 'Print Account Guide', 'Setup Device/Charger', 'Jamf', 'Asset List'],
      who: person('Jamie', 'Fox', 'jfox', { cat: 'Year 7', house: 'Green' }) },
    sx: { title: 'Student Exit', table: 'STUDENT_ACCOUNTS', name: 'StudentExit_EditScreen', student: true,
      checks: ['Archive Profile', 'Sync AD', 'Move Spreadsheet', 'Wipe Device', 'Jamf', 'Asset Spreadsheet'], who: STUDENTS[8] },
    te: { title: 'Staff Entry', table: 'STAFF_MASTERTABLE', name: 'StaffEntry_EditScreen', entry: true,
      checks: ['New Profile', 'Sync AD', 'User Spreadsheet', 'Print Account Guide', 'Setup Device/Charger', 'Jamf', 'Asset List', 'Setup PaperCut', 'Setup PassTab'],
      who: person('Riley', 'Stone', 'rstone', { cat: 'Teacher' }) },
    tx: { title: 'Staff Exit', table: 'STAFF_MASTERTABLE', name: 'StaffExit_EditScreen',
      checks: ['Archive Profile', 'Sync AD', 'Move Spreadsheet', 'Wipe Device', 'Jamf', 'Asset Spreadsheet'], who: STAFF[1] }
  };
  const REG = {
    student: { title: 'Student Accounts', name: 'AccountDetail_StudentAccounts', table: 'STUDENT_ACCOUNTS', box: 'TextSearchBox1_5', user: 'Username' },
    staff: { title: 'Staff Accounts', name: 'AccountDetail_StaffAccounts', table: 'STAFF_MASTERTABLE', box: 'TextSearchBox1_4', user: 'UserName' },
    other: { title: 'Other Accounts', name: 'AccountDetail_OtherAccounts', table: 'STAFF_UTILITY', box: 'TextSearchBox1_6', user: 'UserName' }
  };
  const SHEETS = { all: ['All Repairs', 'btnAllRepairs', 'No filter'], done: ['Completed', 'btnCompleted', 'Status = Complete'], unpaid: ['Unpaid', 'btnUnpaid', 'Status = Invoice Sent'] };

  // What is selected right now (shared by both versions)
  const sel = { device: DEVICES[2], asset: ASSETS[0], repair: REPAIRS[0], account: STUDENTS[0], reg: 'student', form: 'se', sheet: 'all', assetMode: 'multi', holder: 'Ethan Rossi', newRepair: false, borrower: null };

  /* =====================================================================
     Screens: real names, control counts and formulas from each version's source.
     Table names are made generic; the password convention is left out.
     ===================================================================== */
  const PW = [
    '// The password convention is left out of this showcase on purpose',
    'Set(newPassword, "Example-" & Text(RoundDown(Rand() * 9000, 0) + 1000));',
    'ClearCollect(newStudentEntryPassword, newPassword)'
  ].join('\n');
  const OFF = '<b>Switched off in the shipped app</b>Accounts is hidden from the launcher. It’s rebuilt here from the app’s source, in version 1’s own look.';
  const OFF2 = '<b>Switched off in the shipped app</b>Version 2 also hides Accounts. Its account screens kept version 1’s look, so they’re shown here as they are in the source.';
  const DV = '<span class="chip dv">Dataverse</span>', XL = '<span class="chip xl">Excel Online</span>';
  const loanItems = (box, sortVar, status, sortCol) => 'SortByColumns(\n    Filter(\n        LOAN_LISTS,' + (status ? '\n        status = "' + status + '",' : '') +
    '\n        Or(\n            StartsWith(itemName, ' + box + '.Text),\n            StartsWith(assignedTo, ' + box + '.Text),\n            IsNumeric(' + box + '.Text) &&\n                (itemName = "Loan Laptop " & ' + box + '.Text ||\n                 itemName = "Loan iPad " & ' + box + '.Text)\n        )\n    ),\n    "' + (sortCol || 'serialnumber') + '",\n    If(' + sortVar + ', SortOrder.Descending, SortOrder.Ascending)\n)';

  // Screens shared by both versions' account area (v2 kept them in v1's look)
  const ACCOUNT_SCREENS = [
    { id: 'account', name: 'AccountDetail', group: 'Account', parent: 'home', ctl: 'btnStudentEntry', prop: 'OnSelect', n: 18, src: XL, off: true,
      code: 'Navigate(StudentEntry_EditScreen, ScreenTransition.Fade)',
      about: 'Starting and finishing student and staff accounts, the three account registers and a password tool. Every button here opens its own screen.' },
    { id: 'register', name: 'AccountDetail_StudentAccounts', group: 'Account', parent: 'account', ctl: 'BrowseGallery1_5', prop: 'Items', n: 9, src: XL, off: true,
      dyn: () => { const r = REG[sel.reg]; return { name: r.name, ctl: 'BrowseGallery' + r.box.replace('TextSearchBox', ''),
        code: 'SortByColumns(\n    Filter(\n        [@' + r.table + '],\n        StartsWith(FirstName, ' + r.box + '.Text) ||\n        StartsWith(LastName, ' + r.box + '.Text) ||\n        StartsWith(' + r.user + ', ' + r.box + '.Text)\n    ),\n    "' + r.user + '",\n    If(SortDescending8, SortOrder.Descending, SortOrder.Ascending)\n)' }; },
      about: 'An account register, searchable by first name, last name or username. Select someone to open their details.' },
    { id: 'accountdetail', name: 'AccountDetail_StudentAccounts_DetailScreen', group: 'Account', parent: 'register', ctl: 'DetailForm1', prop: 'Item', n: 14, src: XL, off: true,
      dyn: () => ({ name: REG[sel.reg].name + '_DetailScreen', code: 'BrowseGallery' + REG[sel.reg].box.replace('TextSearchBox', '') + '.Selected' }),
      about: 'One account from the register. The register also holds each account’s password, which isn’t shown here.' },
    { id: 'entry', name: 'StudentEntry_EditScreen', group: 'Account', parent: 'account', ctl: 'btnGeneratePassword', prop: 'OnSelect', n: 166, src: XL, off: true,
      dyn: () => { const f = FORMS[sel.form]; return f.entry ? { name: f.name } : { name: f.name, ctl: 'EditForm1', prop: 'DataSource', code: '[@' + f.table + ']' }; },
      code: PW,
      about: 'The entry and exit forms: the person’s details, a starting password for new accounts, the devices to hand out or collect, and the checklist the team works through.' },
    { id: 'pwgen', name: 'PasswordGenerator', group: 'Account', parent: 'account', ctl: 'btnGenerate', prop: 'OnSelect', n: 10, src: '—', off: true,
      code: PW,
      about: 'A quick password tool for student and staff accounts. The real password convention is left out of this showcase.' }
  ];

  const SCREENS = {
    1: [
      { id: 'home', name: 'HomePage', group: 'App', ctl: 'btnLoan', prop: 'OnSelect', n: 10, src: '—',
        code: 'Navigate(LoanDevices, ScreenTransition.Fade)',
        about: 'The launcher. The four letters of the name are the buttons, set in Lato Hairline on the app’s dark navy.' },
      { id: 'loan', name: 'LoanDevices', group: 'Loan', parent: 'home', ctl: 'btnCheckOut', prop: 'OnSelect', n: 9, src: DV,
        code: 'Navigate(LoanDevices_checkout_screen, ScreenTransition.Fade)',
        about: 'The loan menu: check out, check in, or browse every loan device.' },
      { id: 'checkout', name: 'LoanDevices_checkout_screen', group: 'Loan', parent: 'loan', ctl: 'BrowseGallery1_2', prop: 'Items', n: 17, src: DV,
        code: loanItems('TextSearchBox1_2', 'SortDescending2', 'Checked In'),
        about: 'Devices ready to lend. Search by name or borrower, or type just a number: 3 finds Loan Laptop 3 and Loan iPad 3. Select one to check it out.' },
      { id: 'checkin', name: 'LoanDevices_checkin_screen', group: 'Loan', parent: 'loan', ctl: 'browseLoanGallery', prop: 'Items', n: 17, src: DV,
        code: loanItems('TextSearchBox1_3', 'SortDescending2', 'Checked Out'),
        about: 'Devices out on loan. Select one to check it back in. Version 1 shows no message when it saves; the device simply moves lists.' },
      { id: 'alldevices', name: 'LoanDevices_allDevices_Screen', group: 'Loan', parent: 'loan', ctl: 'BrowseGallery1_9', prop: 'Items', n: 17, src: DV,
        code: loanItems('TextSearchBox1_9', 'SortDescending9', ''),
        about: 'Every loan device, whatever its status, with who has it.' },
      { id: 'loandetail', name: 'LoanDevices_checkout_DetailScreen', group: 'Loan', parent: 'checkout', ctl: 'btnCheckOut', prop: 'OnSelect', n: 21, src: DV,
        dyn: () => sel.device.status === 'in'
          ? { name: 'LoanDevices_checkout_EditScreen', ctl: 'btnSubmit', code: 'SubmitForm(Form3Edit);\n\nPatch(\n    LOAN_LISTS,\n    LookUp(LOAN_LISTS, serialID = DataCardValue260.Text),\n    {\n        assignedOn: Today(),\n        status: "Checked Out"\n    }\n);\n\nNavigate(LoanDevices_checkout_DetailScreen, ScreenTransition.Fade);' }
          : sel.device.status === 'out'
            ? { name: 'LoanDevices_checkin_DetailScreen', ctl: 'btnCheckIn', code: 'Patch(\n    LOAN_LISTS,\n    LookUp(LOAN_LISTS, itemName = DataCardValue134.Text),\n    {\n        assignedOn: Today(),\n        status: "Checked In",\n        assignedTo: "IT Stock - COW"\n    }\n)' }
            : { name: 'LoanDevices_allDevices_DetailScreen', ctl: 'icoDelete', code: 'Remove(LOAN_LISTS, BrowseGallery1_9.Selected);\nIf(\n    IsEmpty(Errors(LOAN_LISTS, BrowseGallery1_9.Selected)),\n    Back()\n)' },
        about: 'One loan device. Checked-in devices get a borrower and Check Out; checked-out devices get Check In.' },
      { id: 'asset', name: 'AssetManagement', group: 'Asset', parent: 'home', ctl: 'btnScan', prop: 'OnSelect', n: 16, src: DV,
        code: 'Navigate(ScanScreen, ScreenTransition.Fade)',
        about: 'The asset menu: scan a tag, or search the register.' },
      { id: 'scan', name: 'ScanScreen', group: 'Asset', parent: 'asset', ctl: 'BarcodeReader2', prop: 'OnScan', n: 22, src: DV,
        code: '// ScanningMode: SelectToScan\nClearCollect(ScanCol, BarcodeReader2.Barcodes)',
        about: 'Scan an asset tag with the device camera. One more tap stamps the audit date, puts the device back in stock and keeps the previous owner in its notes.' },
      { id: 'search', name: 'AssetManagement_SearchScreen', group: 'Asset', parent: 'asset', ctl: 'BrowseGallery1', prop: 'Items', n: 14, src: DV,
        code: 'SortByColumns(\n    Filter(\n        ASSET_LISTS,\n        Or(\n            TextSearchBox1.Text in serialNumber,\n            TextSearchBox1.Text in assetID,\n            TextSearchBox1.Text in assignedTo,\n            TextSearchBox1.Text in model\n        )\n    ),\n    "assetid",\n    If(SortDescending1, SortOrder.Descending, SortOrder.Ascending)\n)',
        about: 'Search the asset register by any part of a serial number, asset number, person or model. Try “Go 3”, “A103” or a name.' },
      { id: 'assetdetail', name: 'AssetManagement_SearchScreen_DetailScreen', group: 'Asset', parent: 'search', ctl: 'DetailForm1', prop: 'Item', n: 25, src: DV,
        code: 'BrowseGallery1.Selected',
        about: 'One asset: who has it, when it was last audited, and its notes, including previous owners.' },
      { id: 'repair', name: 'RepairData', group: 'Repair', parent: 'home', ctl: 'btnAllRepairs', prop: 'OnSelect', n: 9, src: XL,
        code: '// Version 1 hands repairs off to the spreadsheet\nLaunch("<repair spreadsheet link>")',
        about: 'In version 1, repairs lived in a spreadsheet and these buttons opened it, filtered three ways. Version 2 brought repairs into the app.' },
      { id: 'sheet', name: 'Repair log (Excel Online)', group: 'Repair', parent: 'repair', tree: false, ctl: 'btnAllRepairs', prop: 'OnSelect', n: '—', src: XL,
        dyn: () => ({ ctl: SHEETS[sel.sheet][1] }),
        code: 'Launch("<repair spreadsheet link>")',
        about: 'What the repair buttons opened: the repair log in Excel Online, outside the app.' }
    ].concat(ACCOUNT_SCREENS),
    2: [
      { id: 'home', name: 'HomePage', group: 'App', ctl: 'cardLoanCheckout', prop: 'Width', n: 59, src: '—',
        code: 'If(\n    Parent.Width < 640, Parent.Width,\n    Parent.Width < 1000, (Parent.Width - 12) / 2,\n    (Parent.Width - 36) / 4\n)',
        about: 'Cards grouped by task. Every colour is a design token and every card reflows: one column on a phone, two on a tablet, four on a desktop.' },
      { id: 'loanhub', name: 'LoanDevices', group: 'Loan', parent: 'home', ctl: 'galLoanHubOverdue', prop: 'Items', n: 49, src: DV,
        code: 'Sort(\n    Filter(\n        LoanOnLoan,\n        !IsBlank(LoanDays) && LoanDays >= sldLoanHubOverdue.Value\n    ),\n    LoanDays,\n    SortOrder.Descending\n)',
        about: 'The loan hub: check out, check in, every device, and the overdue finder. Drag the slider and the overdue list updates live.' },
      { id: 'checkout', name: 'LoanDevices_checkout_screen', group: 'Loan', parent: 'loanhub', ctl: 'galLoanOut', prop: 'Items', n: 22, src: DV,
        code: 'SortByColumns(\n    Filter(\n        LOAN_LISTS,\n        Or(\n            StartsWith(itemName, txtLoanOutSearch.Text),\n            StartsWith(assignedTo, txtLoanOutSearch.Text),\n            StartsWith(assignedStudentNumber, txtLoanOutSearch.Text),\n            IsNumeric(txtLoanOutSearch.Text) && (\n                itemName = "Loan Laptop " & txtLoanOutSearch.Text ||\n                itemName = "Loan iPad " & txtLoanOutSearch.Text\n            )\n        )\n    ),\n    "itemname",\n    If(SortDescending2, SortOrder.Descending, SortOrder.Ascending)\n)',
        about: 'Every loan device with its status. Select one that’s checked in to lend it.' },
      { id: 'checkoutedit', name: 'LoanDevices_checkout_EditScreen', group: 'Loan', parent: 'checkout', ctl: 'frmLoanOut', prop: 'OnSuccess', n: 41, src: DV + XL,
        code: 'IfError(\n    Patch(\n        LOAN_LISTS,\n        Self.LastSubmit,\n        {assignedOn: Today(), status: "Checked Out"}\n    ),\n    Notify("The borrower was saved, but the status was not changed to Checked Out. " & FirstError.Message, NotificationType.Error),\n    // Loan history log: one record per check-out, closed on check-in\n    IfError(\n        Patch(\n            LOAN_HISTORY,\n            Defaults(LOAN_HISTORY),\n            {\n                \'Device name\': Self.LastSubmit.itemName,\n                \'Borrower name\': borrower,\n                \'Checked out on\': Now(),\n                \'Checked out by\': User().FullName\n            }\n        ),\n        Notify(Self.LastSubmit.itemName & " was checked out, but the loan history was not recorded. " & FirstError.Message, NotificationType.Warning),\n        Notify(Self.LastSubmit.itemName & " checked out to " & borrower & ".", NotificationType.Success)\n    );\n    Navigate(LoanDevices_checkout_screen, ScreenTransition.None)\n)',
        about: 'Find the borrower from the active student list (up to 8 matches as you type), or type any name. Confirming saves the loan and writes a line to the loan history.' },
      { id: 'checkin', name: 'LoanDevices_checkin_screen', group: 'Loan', parent: 'loanhub', ctl: 'galLoanIn', prop: 'Items', n: 20, src: DV,
        code: 'SortByColumns(\n    Filter(\n        LOAN_LISTS,\n        status = "Checked Out",\n        Or(\n            StartsWith(itemName, TextSearchBox1_3.Text),\n            StartsWith(assignedTo, TextSearchBox1_3.Text),\n            IsNumeric(TextSearchBox1_3.Text) && (\n                itemName = "Loan Laptop " & TextSearchBox1_3.Text ||\n                itemName = "Loan iPad " & TextSearchBox1_3.Text\n            )\n        )\n    ),\n    "serialnumber",\n    If(SortDescending2, SortOrder.Descending, SortOrder.Ascending)\n)',
        about: 'Devices currently on loan. Select one to check it back in.' },
      { id: 'checkindetail', name: 'LoanDevices_checkin_DetailScreen', group: 'Loan', parent: 'checkin', ctl: 'btnCheckIn', prop: 'OnSelect', n: 24, src: DV,
        code: 'IfError(\n    Patch(\n        LOAN_LISTS,\n        LookUp(LOAN_LISTS, itemName = DataCardValue134.Text),\n        {\n            assignedOn: Today(),\n            status: "Checked In",\n            assignedTo: "IT Stock - COW"\n        }\n    ),\n    Notify("The device was not checked in. " & FirstError.Message, NotificationType.Error),\n    Notify(DataCardValue134.Text & " checked in.", NotificationType.Success);\n    Navigate(LoanDevices_checkin_screen, ScreenTransition.None)\n)',
        about: 'Check a device back in: it returns to IT stock, and the person using the app gets a clear success or failure message.' },
      { id: 'alldevices', name: 'LoanDevices_allDevices_Screen', group: 'Loan', parent: 'loanhub', ctl: 'galLoanAll', prop: 'Items', n: 30, src: DV,
        code: 'SortByColumns(\n    Filter(\n        LOAN_LISTS,\n        Or(\n            chkLoanAllIn.Value && status = "Checked In",\n            chkLoanAllOut.Value && status = "Checked Out",\n            chkLoanAllNA.Value && (IsBlank(status) ||\n                (status <> "Checked In" && status <> "Checked Out"))\n        ),\n        Or(\n            StartsWith(itemName, txtLoanAllSearch.Text),\n            StartsWith(assignedTo, txtLoanAllSearch.Text),\n            StartsWith(assignedStudentNumber, txtLoanAllSearch.Text)\n        )\n    ),\n    "itemname",\n    SortOrder.Ascending\n)',
        about: 'Every loan device. Turn the status filters on and off, or search by device, number or person.' },
      { id: 'loanstats', name: 'LoanStats', group: 'Loan', parent: 'home', ctl: 'App', prop: 'Formulas', n: 118, src: DV + XL,
        code: 'LoanByBucket = Sort(\n    AddColumns(\n        GroupBy(LoanOnLoanDetail, LsBucket, LsBucketSort, LsGroup),\n        LsCount, CountRows(LsGroup)\n    ),\n    LsBucketSort, SortOrder.Ascending\n);\nLoanByType = Sort(\n    AddColumns(GroupBy(LoanOnLoanDetail, LsType, LsGroup), LsCount, CountRows(LsGroup)),\n    LsCount, SortOrder.Descending\n);',
        about: 'Live loan statistics, worked out from the loan list. Check a device out or in and these numbers change.' },
      { id: 'scan', name: 'AssetManagement_ScanScreen', group: 'Asset', parent: 'home', ctl: 'icoRecordAudit', prop: 'OnSelect', n: 32, src: DV,
        code: 'IfError(\n    Patch(\n        ASSET_LISTS,\n        LookUp(ASSET_LISTS, serialNumber = ThisItem.serialNumber),\n        { audit: Now() }\n    ),\n    Notify("The audit date was not recorded. " & FirstError.Message, NotificationType.Error),\n    Notify("Audit recorded for " & ThisItem.assetID & ".", NotificationType.Success)\n);\nSelect(Parent);',
        about: 'Scan, then open the asset to record the audit. Every write is wrapped in IfError, so the person using it always gets a clear success or failure message.' },
      { id: 'assetsearch', name: 'AssetManagement_SearchScreen', group: 'Asset', parent: 'home', ctl: 'BrowseGallery1', prop: 'Items', n: 26, src: DV,
        code: 'SortByColumns(\n    Filter(\n        ASSET_LISTS,\n        Or(\n            TextSearchBox1.Text in serialNumber,\n            TextSearchBox1.Text in assetID,\n            TextSearchBox1.Text in assignedTo,\n            TextSearchBox1.Text in model,\n            // Previous owners are kept in notes by Restock ("Previous Owner: <name>;")\n            TextSearchBox1.Text in notes\n        )\n    ),\n    "assetid",\n    If(SortDescending1, SortOrder.Descending, SortOrder.Ascending)\n)',
        about: 'Search the register by asset number, serial, current or previous owner, or model. Try “Hannah”: she only appears in a device’s notes.' },
      { id: 'assetdetail', name: 'AssetManagement_SearchScreen_DetailScreen', group: 'Asset', parent: 'assetsearch', ctl: 'btnRecordAudit', prop: 'OnSelect', n: 58, src: DV,
        code: 'IfError(\n    Patch(\n        ASSET_LISTS,\n        LookUp(ASSET_LISTS, assetID = selectedAssetID),\n        { audit: Now() }\n    ),\n    Notify("The audit date was not recorded. " & FirstError.Message, NotificationType.Error),\n    Notify("Audit recorded for asset " & selectedAssetID & ".", NotificationType.Success)\n)',
        about: 'One asset. Record an audit, or return it to ICT stock: the current holder is saved to the notes as a previous owner.' },
      { id: 'userdevices', name: 'AssetUserDevices', group: 'Asset', parent: 'assetstats', ctl: 'galAsUserDevices', prop: 'Items', n: 20, src: DV,
        code: 'Sort(\n    Switch(\n        locAssetMode,\n        "unknown", AssetUnknown,\n        "missing", AssetMissing,\n        Filter(AssetRows, AsUserKey = locAssetUserKey)\n    ),\n    assetID,\n    SortOrder.Ascending\n)',
        about: 'One screen, three lists: every device a person holds, devices marked missing in their notes, or devices with no known user.' },
      { id: 'assetstats', name: 'AssetManagement', group: 'Asset', parent: 'home', ctl: 'App', prop: 'Formulas', n: 182, src: DV,
        code: 'AssetByAudit = Sort(\n    AddColumns(\n        GroupBy(AssetRows, AsAudit, AsAuditSort, AsGroup),\n        AsCount, CountRows(AsGroup)\n    ),\n    AsAuditSort, SortOrder.Ascending\n);\nAssetMissing = Filter(AssetRows, "missing" in Lower(Coalesce(notes, "")));\nAssetUnknown = Filter(AssetRows, AsHolderType = "Unknown");',
        about: 'The asset dashboard: who holds what, what’s missing, what hasn’t been audited and when leases end. The totals are worked out from the sample assets, so they match the lists behind them.' },
      { id: 'repairs', name: 'RepairData', group: 'Repair', parent: 'home', ctl: 'App', prop: 'Formulas', n: 82, src: XL,
        code: 'RepStage, With(\n    {s: Lower(Trim(Status))},\n    If(\n        s = "parent contact pending", 1,\n        s = "parent contacted", 2,\n        s = "sent for repair", 3,\n        StartsWith(s, "repair complete"), 4,\n        s = "invoice sent" || StartsWith(s, "waiting payment"), 5,\n        s = "invoice paid", 6,\n        s = "complete", 7,\n        0\n    )\n)',
        about: 'Repairs, now inside the app. Years of free-text statuses are mapped onto one seven-stage workflow. Search the list, add a repair, or open one to step it through.' },
      { id: 'repairdetail', name: 'RepairDetail', group: 'Repair', parent: 'repairs', ctl: 'btnRepStepSave', prop: 'OnSelect', n: 66, src: XL,
        code: 'IfError(\n    Switch(\n        locStepKey,\n        "contacted", Patch(REPAIR_LOG, rec, {Status: "Parent Contacted", Note: newNote}),\n        "sent", Patch(REPAIR_LOG, rec, {Status: "Sent for Repair", Note: newNote}),\n        "repaired", Patch(REPAIR_LOG, rec, {Status: "Repair Complete / Awaiting Invoice", Note: newNote}),\n        "invoiced", Patch(REPAIR_LOG, rec, {Status: "Invoice Sent", Note: newNote}),\n        "paid", Patch(REPAIR_LOG, rec, {Status: "Invoice Paid", Note: newNote}),\n        "returned", Patch(REPAIR_LOG, rec, {Status: "Complete", Note: newNote})\n    ),\n    Notify("The repair was not updated. " & FirstError.Message, NotificationType.Error),\n    Notify("Repair #" & locRepairId & " updated.", NotificationType.Success);\n    UpdateContext({locStepKey: Blank()})\n)',
        about: 'A guided “what happens next” for each repair. Each step updates the status and adds a dated line to the repair’s notes.' },
      { id: 'repairedit', name: 'RepairEdit', group: 'Repair', parent: 'repairs', ctl: 'btnRepESave', prop: 'OnSelect', n: 92, src: XL,
        code: 'With(\n    {newId: If(locRepairMode = "edit", locRepairId, RepairNextId)},\n    IfError(\n        Patch(\n            REPAIR_LOG,\n            If(locRepairMode = "edit", LookUp(REPAIR_LOG, ID = locRepairId), Defaults(REPAIR_LOG)),\n            {\n                ID: newId,\n                Status: ddRepEStatus.Selected.Value,\n                \'Student/User\': Trim(txtRepEStudent.Text),\n                Year: Trim(txtRepEYear.Text),\n                \'Serial number\': Trim(txtRepESerial.Text),\n                Device: Trim(txtRepEDevice.Text),\n                Fault: Trim(txtRepEFault.Text),\n                Quote: Trim(txtRepEQuote.Text)\n            }\n        ),\n        Notify("The repair was not saved. " & FirstError.Message, NotificationType.Error),\n        Notify(If(locRepairMode = "edit", "Repair #" & newId & " saved.", "Repair #" & newId & " added."), NotificationType.Success);\n        Navigate(RepairDetail, ScreenTransition.None, {locRepairId: newId})\n    )\n)',
        about: 'Add a repair or edit one. The same screen does both, and the next ID is worked out from the log.' }
    ].concat(ACCOUNT_SCREENS.map(s => Object.assign({}, s, { note: OFF2 })))
  };

  const studio = $('.studio');
  if (!studio) return portal();
  const phone = $('.phone', studio);
  const state = { ver: 2, cur: { 1: 'home', 2: 'home' }, ret: { 1: {}, 2: {} } };
  const find = (v, id) => SCREENS[v].find(s => s.id === id);
  const conf = s => Object.assign({}, s, s.dyn ? s.dyn() : {});

  // Version 2 kept version 1's account screens: copy them in, so both versions share one set of markup
  ACCOUNT_SCREENS.forEach(a => {
    const src = $('.scr[data-v="1"][data-id="' + a.id + '"]', phone);
    const copy = src.cloneNode(true);
    copy.dataset.v = '2';
    phone.appendChild(copy);
  });

  /* ---------- Tree view ---------- */
  const SCR_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 18h4"/></svg>';
  function buildTree() {
    const tree = $('.tree', studio);
    tree.innerHTML = '';
    const groups = {};
    SCREENS[state.ver].filter(s => s.tree !== false).forEach(s => { (groups[s.group] = groups[s.group] || []).push(s); });
    Object.keys(groups).forEach(g => {
      const wrap = document.createElement('div');
      wrap.className = 'tgroup';
      wrap.innerHTML = '<p>' + g + '</p>';
      groups[g].forEach(s => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tnode';
        b.dataset.id = s.id;
        b.title = s.name;
        b.innerHTML = SCR_ICON + '<span>' + s.name + '</span>' + (s.off ? '<em class="off">off</em>' : '');
        b.addEventListener('click', () => show(s.id));
        wrap.appendChild(b);
      });
      tree.appendChild(wrap);
    });
  }

  /* ---------- Showing a screen ---------- */
  function show(id, from) {
    const v = state.ver, s0 = find(v, id);
    if (!s0) return;
    if (from && from !== id) state.ret[v][id] = from;
    state.cur[v] = id;
    const scr = $('.scr[data-v="' + v + '"][data-id="' + id + '"]', phone);
    $$('.scr', phone).forEach(el => el.classList.toggle('on', el === scr));
    if (RENDER[id]) RENDER[id](scr, v);   // fill the screen first, so dynamic names below are current
    enter(scr);
    const s = conf(s0);
    $$('.tnode', studio).forEach(n => n.setAttribute('aria-current', n.dataset.id === id ? 'true' : 'false'));

    $('.fx-ctl', studio).textContent = s.ctl;
    $('.fx-name', studio).textContent = s.prop;
    $('.fx-code code', studio).innerHTML = highlight(s.code);
    $('.fx-code', studio).scrollTop = 0;

    $('.p-title', studio).textContent = s.name;
    $('.p-about', studio).textContent = s.about;
    $('.p-ctl', studio).textContent = typeof s.n === 'number' ? s.n.toLocaleString('en-AU') + ' in the source' : s.n;
    $('.p-src', studio).innerHTML = s.src;
    const note = $('.p-note', studio);
    note.hidden = !s.off;
    note.innerHTML = s.off ? (s.note || OFF) : '';

    $('.st-sname', studio).textContent = s.name;
    $('.st-dim', studio).textContent = v === 1 ? '640 × 1136 · Phone' : 'Responsive · phone preview';
  }
  const refresh = () => show(state.cur[state.ver]);
  function back() {
    const v = state.ver, id = state.cur[v], s = find(v, id);
    const to = state.ret[v][id] || (s && s.parent) || 'home';
    delete state.ret[v][id];
    show(to);
  }

  function setVersion(v) {
    state.ver = v;
    studio.dataset.ver = v;
    document.body.dataset.ver = v;
    $('.st-vname', studio).textContent = 'Version ' + v;
    $$('.vswitch button').forEach(b => b.setAttribute('aria-checked', b.dataset.ver === String(v) ? 'true' : 'false'));
    hideNotify();
    buildTree();
    show(state.cur[v]);
  }
  $$('.vswitch button').forEach(b => b.addEventListener('click', () => setVersion(+b.dataset.ver)));
  $('.vswitch').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const v = state.ver === 1 ? 2 : 1;
    setVersion(v);
    $('.vswitch button[data-ver="' + v + '"]').focus();
  });

  // Resets when a screen opens: charts animate in, scans reset
  function enter(scr) {
    $$('.v2-bars[data-bars]', scr).forEach(el => bars(el, JSON.parse(el.dataset.bars)));
    $$('[data-scanres]', scr).forEach(r => { r.hidden = true; });
    $$('.scanview', scr).forEach(sv => sv.classList.remove('scanning'));
    const body = $('.v2-body', scr);
    if (body && !scr.dataset.keepScroll) body.scrollTop = 0;
    delete scr.dataset.keepScroll;
  }

  /* ---------- Notify, like Power Apps (only version 2 calls it) ---------- */
  const nt = $('[data-notify]', phone);
  let ntTimer;
  function notify(text, kind) {
    if (state.ver !== 2) return;
    nt.className = 'notify' + (kind === 'err' ? ' err' : '');
    $('span', nt).textContent = text;
    nt.hidden = false;
    nt.style.display = "";
    clearTimeout(ntTimer);
    ntTimer = setTimeout(hideNotify, 2600);
  }
  function hideNotify() { nt.hidden = true; nt.style.display = "none"; }

  /* ---------- Small rendering helpers ---------- */
  const q = scr => { const i = $('[data-q]', scr); return i ? i.value : ''; };
  const slot = (scr, name) => $('[data-slot="' + name + '"]', scr);
  const dl = rows => rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('');
  const count = (scr, n, word) => { const c = $('[data-count]', scr); if (c) c.textContent = plural(n, word); };
  function bars(el, data) {
    const max = Math.max(1, ...data.map(d => d[1]));
    el.innerHTML = data.map(d => '<div class="row"><span>' + esc(d[0]) + '</span><span class="track"><span class="fill" data-w="' +
      (d[1] / max * 100).toFixed(1) + '"></span></span><span class="n">' + d[1].toLocaleString('en-AU') + '</span></div>').join('');
    requestAnimationFrame(() => requestAnimationFrame(() => { $$('.fill', el).forEach(f => { f.style.width = f.dataset.w + '%'; }); }));
  }
  const groupCount = (rows, key, order) => {
    const m = new Map((order || []).map(k => [k, 0]));
    rows.forEach(r => { const k = key(r); m.set(k, (m.get(k) || 0) + 1); });
    return Array.from(m.entries());
  };
  const empty1 = t => '<li class="empty">' + t + '</li>';
  const empty2 = t => '<li class="empty">' + t + '</li>';
  const v1row = (act, key, b, span, em) => '<li><button type="button" data-act="' + act + '" data-key="' + esc(key) + '"><b>' + esc(b) + '</b><span>' + esc(span) + '</span>' + (em || '<em aria-hidden="true">›</em>') + '</button></li>';
  const v2row = (act, key, b, span, right) => '<li><button type="button" data-act="' + act + '" data-key="' + esc(key) + '"><b>' + esc(b) + '</b><span>' + esc(span) + '</span>' + (right || '') + '</button></li>';
  const loanBadge = d => '<em class="badge ' + (d.status === 'in' ? 'ok' : d.status === 'out' ? 'info' : 'warn') + '">' + STATUS_TEXT[d.status] + '</em>';
  const v1tag = d => '<em class="tag ' + d.status + '">' + STATUS_TEXT[d.status] + '</em>';
  const loanBucket = n => n <= 7 ? '0 to 7 days' : n <= 14 ? '8 to 14 days' : n <= 30 ? '15 to 30 days' : n <= 60 ? '31 to 60 days' : 'Over 60 days';
  const auditBucket = a => a.audit === null ? 'Never or unreadable' : a.audit <= 90 ? 'Last 90 days' : a.audit <= 180 ? '3 to 6 months' : a.audit <= 365 ? '6 to 12 months' : 'Over a year';
  const HOLDER = { Student: 'Students', Staff: 'Staff', Utility: 'Utility', Stock: 'ICT stock', Unknown: 'Unknown user name' };
  // Sample lease end years, by laptop model
  const LEASE_END = { 'Surface Laptop Go 2': 2026, 'Surface Laptop Go 3': 2027, 'ThinkPad L13': 2027, 'Surface Laptop 5': 2028 };

  /* =====================================================================
     Renderers, one per screen id (the version decides the look)
     ===================================================================== */
  const RENDER = {
    checkout(scr, v) {
      const query = q(scr);
      if (v === 1) {
        const rows = DEVICES.filter(d => d.status === 'in' && loanMatch(d, query)).sort(bySerial);
        $('[data-list]', scr).innerHTML = rows.length ? rows.map(d => v1row('loan', d.name, d.name, 'S/N ' + d.serial + ' · Checked In')).join('') : empty1('No available devices match “' + esc(query) + '”.');
      } else {
        const rows = DEVICES.filter(d => loanMatch(d, query)).sort(byName);
        count(scr, rows.length, 'device');
        $('[data-list]', scr).innerHTML = rows.length ? rows.map(d => v2row('loan', d.name, d.name, d.status === 'in' ? 'Ready to lend · S/N ' + d.serial : 'Assigned to ' + d.to, loanBadge(d))).join('') : empty2('No devices match the search.');
      }
    },
    checkin(scr, v) {
      const query = q(scr), rows = DEVICES.filter(d => d.status === 'out' && loanMatch(d, query)).sort(bySerial);
      if (v === 1) {
        $('[data-list]', scr).innerHTML = rows.length ? rows.map(d => v1row('loan', d.name, d.name, 'Assigned to ' + d.to)).join('') : empty1('Nothing on loan matches “' + esc(query) + '”.');
      } else {
        count(scr, rows.length, 'device');
        $('[data-list]', scr).innerHTML = rows.length ? rows.map(d => v2row('loan', d.name, d.name, 'Assigned to ' + d.to + ' · ' + plural(d.days, 'day'), '<span class="days">' + plural(d.days, 'day') + '</span>')).join('') : empty2('Nothing on loan matches the search.');
      }
    },
    alldevices(scr, v) {
      const query = q(scr);
      if (v === 1) {
        const rows = DEVICES.filter(d => loanMatch(d, query)).sort(bySerial);
        $('[data-list]', scr).innerHTML = rows.length ? rows.map(d => v1row('loan', d.name, d.name, d.status === 'in' ? 'S/N ' + d.serial : d.to, v1tag(d))).join('') : empty1('No devices match “' + esc(query) + '”.');
      } else {
        const on = {}; $$('[data-chip]', scr).forEach(c => { on[c.dataset.chip] = c.checked; });
        const rows = DEVICES.filter(d => on[d.status] && loanMatch(d, query)).sort(byName);
        count(scr, rows.length, 'device');
        $('[data-list]', scr).innerHTML = rows.length ? rows.map(d => v2row('loan', d.name, d.name, (d.status === 'in' ? 'IT stock' : d.to) + ' · Last changed ' + fmt(dateAgo(d.days)), loanBadge(d))).join('') : empty2('No devices match the filters.');
      }
    },
    loandetail(scr) {
      const d = sel.device;
      slot(scr, 'title').textContent = d.name;
      const rows = [['Item', d.name], ['Serial', d.serial], ['Status', STATUS_TEXT[d.status]], ['Assigned to', d.to], ['Assigned on', fmt(dateAgo(d.days))]];
      let action = '';
      if (d.status === 'in') action = '<label>Assigned to<input type="text" data-assign placeholder="Borrower’s name"></label><button type="button" class="v1-action" data-act="v1checkout">Check Out</button>';
      else if (d.status === 'out') action = '<button type="button" class="v1-action" data-act="v1checkin">Check In</button>';
      else action = '<p class="v1-note">This device is neither checked in nor out, so there’s nothing to do here.</p>';
      slot(scr, 'body').innerHTML = '<dl>' + dl(rows.map(r => [r[0], esc(r[1])])) + '</dl>' + action;
    },
    checkoutedit(scr) {
      if (sel.device.status !== "in") sel.device = DEVICES.find(x => x.status === "in");
      const d = sel.device;
      slot(scr, 'title').textContent = 'Check out ' + d.name;
      slot(scr, 'device').innerHTML = dl([['Device', esc(d.name)], ['Serial', esc(d.serial)], ['Status', STATUS_TEXT[d.status]]]);
      sel.borrower = null;
      $('[data-borrower]', scr).value = '';
      $('[data-assign]', scr).value = '';
      suggest(scr);
    },
    checkindetail(scr) {
      if (sel.device.status !== "out") sel.device = DEVICES.find(x => x.status === "out");
      const d = sel.device;
      slot(scr, 'title').textContent = 'Check in ' + d.name;
      slot(scr, 'device').innerHTML = dl([['Device', esc(d.name)], ['Serial', esc(d.serial)], ['On loan since', fmt(dateAgo(d.days))], ['Days out', d.days]]);
      slot(scr, 'who').innerHTML = 'Currently assigned to <b>' + esc(d.to) + '</b>' + (d.year ? ' (' + esc(d.year) + ')' : '');
    },
    loanhub(scr) {
      const nIn = DEVICES.filter(d => d.status === 'in').length, nOut = DEVICES.filter(d => d.status === 'out').length;
      $('[data-count="in"]', scr).textContent = plural(nIn, 'device') + ' ready to lend';
      $('[data-count="out"]', scr).textContent = plural(nOut, 'device') + ' on loan';
      overdue(scr);
    },
    assetstats(scr) {
      const students = ASSETS.filter(a => a.role === 'Student'), laptops = ASSETS.filter(a => a.type === 'Laptop');
      $('[data-kpis]', scr).innerHTML = '<div><b>' + ASSETS.length + '</b><span>Total assets</span></div><div><b>' + students.length + '</b><span>Student devices in use</span></div>' +
        '<div class="warn"><b>' + ASSETS.filter(isMissing).length + '</b><span>Missing (from notes)</span></div><div class="bad"><b>' + ASSETS.filter(a => a.audit === null).length + '</b><span>Never audited or unreadable</span></div>';
      bars($('[data-chart="holders"]', scr), groupCount(ASSETS, a => HOLDER[a.role], Object.values(HOLDER)));
      bars($('[data-chart="types"]', scr), groupCount(ASSETS, a => a.type, ['Laptop', 'iPad', 'Desktop']));
      bars($('[data-chart="audits"]', scr), groupCount(ASSETS, auditBucket, ['Last 90 days', '3 to 6 months', '6 to 12 months', 'Over a year', 'Never or unreadable']));
      bars($('[data-chart="years"]', scr), groupCount(students, a => a.cat, ['Year 7', 'Year 8', 'Year 9', 'Year 10', 'Year 11', 'Year 12']));
      bars($('[data-chart="leases"]', scr), groupCount(laptops, a => 'Lease ends ' + LEASE_END[a.model], ['Lease ends 2026', 'Lease ends 2027', 'Lease ends 2028']));
    },
    loanstats(scr) {
      const out = DEVICES.filter(d => d.status === 'out'), nIn = DEVICES.filter(d => d.status === 'in').length;
      const over = out.filter(d => d.days > 7).length, avg = out.length ? out.reduce((t, d) => t + d.days, 0) / out.length : 0;
      $('[data-kpis]', scr).innerHTML = '<div><b>' + out.length + '</b><span>On loan now</span></div><div><b>' + nIn + '</b><span>Available</span></div>' +
        '<div class="warn"><b>' + over + '</b><span>On loan over 7 days</span></div><div><b>' + avg.toFixed(1) + '</b><span>Average days out</span></div>';
      bars($('[data-chart="loanage"]', scr), groupCount(out, d => loanBucket(d.days), ['0 to 7 days', '8 to 14 days', '15 to 30 days', '31 to 60 days', 'Over 60 days']));
      bars($('[data-chart="loanyear"]', scr), groupCount(out, d => d.year || 'Staff or not matched', ['Year 7', 'Year 8', 'Year 9', 'Year 10', 'Year 11', 'Year 12', 'Staff or not matched']).filter(r => r[1] || r[0] === 'Staff or not matched'));
      bars($('[data-chart="loantype"]', scr), groupCount(out, devType, ['Laptop', 'iPad']).sort((a, b) => b[1] - a[1]));
    },
    search(scr) {
      const query = q(scr), rows = ASSETS.filter(a => assetMatch(a, query, false)).sort((a, b) => a.id.localeCompare(b.id));
      $('[data-list]', scr).innerHTML = rows.length ? rows.map(a => v1row('asset', a.id, a.type + ' · #' + a.id, a.model + ' · ' + (a.to || 'Unknown user'))).join('') : empty1('No assets match “' + esc(query) + '”.');
    },
    assetsearch(scr) {
      const query = q(scr), rows = ASSETS.filter(a => assetMatch(a, query, true)).sort((a, b) => a.id.localeCompare(b.id));
      count(scr, rows.length, 'asset');
      $('[data-list]', scr).innerHTML = rows.length ? rows.map(a => v2row('asset', a.id, a.type + ' · #' + a.id, a.model + ' · ' + (a.to || 'Unknown user name'), auditBadge(a))).join('') : empty2('No assets match the search.');
    },
    assetdetail(scr, v) {
      const a = sel.asset;
      const rows = [['Asset', a.id], ['Type', a.type], ['Brand', a.brand], ['Model', a.model], ['Serial', a.serial], ['Holder', a.to || 'Unknown user name'], ['Group', a.role + (a.cat ? ' · ' + a.cat : '')], ['Last audit', auditText(a)]];
      if (v === 1) {
        slot(scr, 'title').textContent = a.type + ' · #' + a.id;
        slot(scr, 'body').innerHTML = '<dl>' + dl(rows.concat([['Notes', a.notes || '—']]).map(r => [r[0], esc(r[1])])) + '</dl>';
        return;
      }
      slot(scr, 'title').textContent = a.type + ' · #' + a.id;
      slot(scr, 'badge').innerHTML = auditBadge(a);
      slot(scr, 'device').innerHTML = dl(rows.map(r => [r[0], esc(r[1])]));
      slot(scr, 'notes').textContent = a.notes || 'No notes.';
      const h = slot(scr, 'holder');
      h.textContent = isPerson(a) ? 'All devices held by ' + a.to : '';
      $('[data-act="restock"]', scr).disabled = a.role === 'Stock';
    },
    userdevices(scr) {
      let title, meta, rows;
      if (sel.assetMode === 'missing') { title = 'Missing devices'; meta = 'Devices with “missing” in their notes.'; rows = ASSETS.filter(isMissing); }
      else if (sel.assetMode === 'unknown') { title = 'Unknown devices'; meta = 'Devices with no user name the app can match.'; rows = ASSETS.filter(a => a.role === 'Unknown'); }
      else if (sel.assetMode === 'multi') {
        title = 'Users with more than one device';
        const groups = groupCount(ASSETS.filter(isPerson), a => a.to).filter(g => g[1] > 1);
        meta = groups.length ? 'Select a person to see their devices.' : 'Nobody holds more than one device.';
        slot(scr, 'title').textContent = title;
        slot(scr, 'meta').textContent = meta;
        $('[data-list]', scr).innerHTML = groups.map(g => v2row('holder', g[0], g[0], plural(g[1], 'device'), '<em class="badge info">' + g[1] + '</em>')).join('');
        return;
      } else { title = 'Devices held by ' + sel.holder; meta = ''; rows = ASSETS.filter(a => a.to === sel.holder); }
      slot(scr, 'title').textContent = title;
      slot(scr, 'meta').textContent = meta || plural(rows.length, 'device') + '.';
      $('[data-list]', scr).innerHTML = rows.length ? rows.map(a => v2row('asset', a.id, a.type + ' · #' + a.id, a.model + ' · Notes · ' + (a.notes || 'none'), auditBadge(a))).join('') : empty2('No devices.');
    },
    repairs(scr) {
      const done = REPAIRS.filter(r => r.stage === 7).length, unpaid = REPAIRS.filter(r => r.stage === 5).length;
      $('[data-kpis]', scr).innerHTML = '<div><b>' + REPAIRS.length + '</b><span>Repairs this year</span></div><div class="ok"><b>' + done + '</b><span>Completed</span></div>' +
        '<div class="warn"><b>' + unpaid + '</b><span>Awaiting payment</span></div><div><b>' + (REPAIRS.length - done - unpaid) + '</b><span>Outstanding</span></div>';
      bars($('[data-chart="repstatus"]', scr), BADGE.map((b, i) => [b[1], REPAIRS.filter(r => r.stage === i + 1).length]));
      const query = lc(q(scr).trim());
      const rows = REPAIRS.filter(r => !query || [String(r.id), r.who, r.serial, r.device, r.fault].some(x => lc(x).includes(query))).sort((a, b) => b.id - a.id);
      count(scr, rows.length, 'repair');
      $('[data-list]', scr).innerHTML = rows.length ? rows.map(r => v2row('repair', r.id, '#' + r.id + ' · ' + r.fault, r.device + ' · ' + r.who + (r.year ? ' · ' + r.year : ''), badgeFor(r.stage))).join('') : empty2('No repairs match the search and filters.');
    },
    repairdetail(scr) {
      const r = sel.repair;
      slot(scr, 'title').textContent = '#' + r.id + ' · ' + r.fault;
      slot(scr, 'badge').innerHTML = badgeFor(r.stage);
      $('[data-steps]', scr).innerHTML = STEPS.map((t, i) => '<li class="' + (i + 1 < r.stage || r.stage === 7 ? 'done' : i + 1 === r.stage ? 'now' : '') + '">' + t + '</li>').join('');
      const nb = $('[data-act="nextstep"]', scr);
      nb.disabled = r.stage === 7;
      nb.textContent = r.stage === 7 ? 'Repair closed' : 'Record: ' + STEPS[r.stage].toLowerCase();
      slot(scr, 'device').innerHTML = dl([['Student', esc(r.who)], ['Year', esc(r.year || '—')], ['Device', esc(r.device)], ['Serial', esc(r.serial || '—')], ['Entered', r.entered], ['Quote', esc(r.quote || '—')], ['Status', STATUS[r.stage - 1]]]);
      slot(scr, 'notes').innerHTML = r.notes.length ? r.notes.map(n => '<li>' + esc(n) + '</li>').join('') : '<li>No notes yet.</li>';
    },
    repairedit(scr) {
      const r = sel.newRepair ? { who: '', year: '', device: '', serial: '', fault: '', quote: '', stage: 1 } : sel.repair;
      slot(scr, 'title').textContent = sel.newRepair ? 'New repair' : 'Edit repair #' + r.id;
      const st = $('[data-f="stage"]', scr);
      st.innerHTML = STATUS.map((s, i) => '<option value="' + (i + 1) + '">' + s + '</option>').join('');
      ['who', 'year', 'device', 'serial', 'fault', 'quote'].forEach(k => { $('[data-f="' + k + '"]', scr).value = r[k] || ''; });
      st.value = r.stage;
    },
    sheet(scr) {
      const [label, , filter] = SHEETS[sel.sheet];
      slot(scr, 'filter').textContent = 'Opened from “' + label + '” · Filter: ' + filter;
      const rows = REPAIRS.filter(r => sel.sheet === 'all' || (sel.sheet === 'done' ? r.stage === 7 : r.stage === 5)).sort((a, b) => a.id - b.id);
      slot(scr, 'body').innerHTML = '<table><thead><tr><th class="rn"></th><th>ID</th><th>Status</th><th>Student/User</th><th>Year</th><th>Device</th><th>Fault</th><th>Quote</th><th>Entered</th></tr></thead><tbody>' +
        rows.map((r, i) => '<tr><td class="rn">' + (i + 2) + '</td><td>' + r.id + '</td><td>' + STATUS[r.stage - 1] + '</td><td>' + esc(r.who) + '</td><td>' + esc(r.year) + '</td><td>' + esc(r.device) + '</td><td>' + esc(r.fault) + '</td><td>' + esc(r.quote) + '</td><td>' + r.entered + '</td></tr>').join('') + '</tbody></table>';
    },
    register(scr) {
      const r = REG[sel.reg], query = q(scr);
      slot(scr, 'title').textContent = r.title;
      const rows = REGISTERS[sel.reg].filter(p => !query || starts(p.first, query) || starts(p.last, query) || starts(p.user, query)).sort((a, b) => a.user.localeCompare(b.user));
      $('[data-list]', scr).innerHTML = rows.length ? rows.map(p => v1row('account', p.user, p.name, p.user + ' · ' + p.cat)).join('') : empty1('No accounts match “' + esc(query) + '”.');
    },
    accountdetail(scr) {
      const p = sel.account;
      slot(scr, 'title').textContent = p.name;
      const rows = [['First name', p.first], ['Last name', p.last], ['Username', p.user], ['Category', p.cat]].concat(p.house ? [['House', p.house]] : []).concat([['Status', p.status], ['Password', 'Hidden in this showcase']]);
      const devices = ASSETS.filter(a => a.to === p.name);
      slot(scr, 'body').innerHTML = '<dl>' + dl(rows.map(r => [r[0], esc(r[1])])) + '</dl>' +
        (devices.length ? '<p class="v1-note">Devices</p><ul class="v1-devs">' + devices.map(a => '<li>#' + a.id + ' <span>· ' + esc(a.model) + '</span></li>').join('') + '</ul>' : '');
    },
    entry(scr) {
      const f = FORMS[sel.form], p = f.who;
      slot(scr, 'title').textContent = f.title;
      const field = (label, value, extra) => '<label>' + label + '<input type="text" value="' + esc(value) + '"' + (extra || '') + '></label>';
      let html = field('First name', p.first) + field('Last name', p.last) + field(f.student ? 'Username' : 'User Name', p.user) +
        (f.student ? field('Year Level', p.cat) + field('House', p.house) : field('Category', p.cat));
      if (f.entry) {
        html += '<label class="pw">Password<span class="pwrow"><output data-pw>Example-4821</output><button type="button" data-act="gen">Generate</button></span></label>' +
          field('Asset Number', '', ' placeholder="Asset to hand out"');
      } else {
        const devices = ASSETS.filter(a => a.to === p.name);
        html += '<label>Devices to collect</label><ul class="v1-devs">' + (devices.length ? devices.map(a => '<li>#' + a.id + ' <span>· ' + esc(a.model) + '</span></li>').join('') : '<li>None recorded</li>') + '</ul>' +
          '<label>Note<textarea aria-label="Note">Leaving at the end of term</textarea></label>';
      }
      html += '<fieldset class="v1-checks"><legend>' + (f.entry ? 'Setup checklist' : 'Exit checklist') + '</legend>' +
        f.checks.map((c, i) => '<label><input type="checkbox"' + (i < 2 ? ' checked' : '') + '> ' + c + '</label>').join('') + '</fieldset>';
      if (f.entry) html += '<button type="button" class="v1-guide" data-act="guide">Create Guide</button><div class="v1-guidebox" data-guide hidden></div>';
      slot(scr, 'body').innerHTML = html;
    }
  };

  /* v2 overdue list on the loan hub */
  function overdue(scr) {
    const slider = $('[data-overdue]', scr), n = +slider.value;
    const rows = DEVICES.filter(d => d.status === 'out' && d.days >= n).sort((a, b) => b.days - a.days);
    $('[data-overdue-label]', scr).textContent = 'On loan for ' + plural(n, 'day') + ' or more · ' + plural(rows.length, 'device');
    $('[data-list="overdue"]', scr).innerHTML = rows.length
      ? rows.map(d => v2row('loan', d.name, d.name, d.to + (d.year ? ' · ' + d.year : ''), '<span class="days">' + plural(d.days, 'day') + '</span>')).join('')
      : empty2('No devices have been on loan that long.');
  }

  /* v2 student picker on check-out: active students, up to 8 matches */
  function suggest(scr) {
    const box = $('[data-borrower]', scr), list = $('[data-suggest]', scr), hint = box.closest('.v2-form').querySelector('.v2-hint');
    const text = box.value.trim();
    const matches = text ? STUDENTS.filter(p => starts(p.name, text) || starts(p.last, text) || starts(p.user, text)).slice(0, 8) : [];
    list.innerHTML = sel.borrower ? '' : matches.map(p => '<li><button type="button" data-act="pick" data-key="' + p.user + '">' + esc(p.name) + '<span>' + p.user + ' · ' + p.cat + '</span></button></li>').join('');
    hint.textContent = sel.borrower ? 'Borrower: ' + sel.borrower.name + ' (' + sel.borrower.cat + '). Change the name in Assigned to if needed.'
      : !text ? STUDENTS.length + ' active students available. Start typing to search.'
        : !matches.length ? 'No students match. Check the spelling, or type the name in Assigned to.'
          : 'Showing up to 8 matches. Select one.';
  }

  /* =====================================================================
     Actions inside the phone
     ===================================================================== */
  const ACT = {
    back,
    loan(el) {
      sel.device = DEVICES.find(d => d.name === el.dataset.key);
      if (state.ver === 1) return show('loandetail', state.cur[1]);
      if (sel.device.status === 'in') return show('checkoutedit', state.cur[2]);
      if (sel.device.status === 'out') return show('checkindetail', state.cur[2]);
      notify(sel.device.name + ' isn’t checked in or out, so it can’t be lent right now.', 'err');
    },
    v1checkout(el, scr) {
      const who = $('[data-assign]', scr).value.trim();
      if (!who) { $('[data-assign]', scr).focus(); return; }
      Object.assign(sel.device, { status: 'out', to: who, year: (STUDENTS.find(p => lc(p.name) === lc(who)) || {}).cat || '', days: 0 });
      back();
    },
    v1checkin() { Object.assign(sel.device, { status: 'in', to: STOCK, year: '', days: 0 }); back(); },
    pick(el, scr) {
      sel.borrower = STUDENTS.find(p => p.user === el.dataset.key);
      $('[data-borrower]', scr).value = sel.borrower.name;
      $('[data-assign]', scr).value = sel.borrower.name;
      suggest(scr);
    },
    checkout(el, scr) {
      const who = $('[data-assign]', scr).value.trim();
      if (!who) { notify('Enter who is borrowing the device in Assigned to.', 'err'); $('[data-assign]', scr).focus(); return; }
      const match = STUDENTS.find(p => lc(p.name) === lc(who));
      Object.assign(sel.device, { status: 'out', to: who, year: match ? match.cat : '', days: 0 });
      notify(sel.device.name + ' checked out to ' + who + '.');
      show('checkout');
    },
    checkin() {
      const name = sel.device.name;
      Object.assign(sel.device, { status: 'in', to: STOCK, year: '', days: 0 });
      notify(name + ' checked in.');
      show('checkin');
    },
    overdue() { show('loanhub', 'home'); const b = $('.scr.on .v2-body', phone), a = $('.scr.on [data-anchor="overdue"]', phone); if (b && a) b.scrollTop = a.offsetTop - 40; },
    scan(el, scr) {
      const view = $('[data-scanview]', scr), res = $('[data-scanres]', scr);
      res.hidden = true;
      view.classList.add('scanning');
      setTimeout(() => { view.classList.remove('scanning'); res.hidden = false; }, reduce ? 0 : 1300);
    },
    asset(el) { sel.asset = ASSETS.find(a => a.id === el.dataset.key); show('assetdetail', state.cur[state.ver]); },
    openasset(el) { sel.asset = ASSETS.find(a => a.id === el.dataset.key); show('assetdetail', 'scan'); },
    audit() { sel.asset.audit = 0; notify('Audit recorded for asset ' + sel.asset.id + '.'); refresh(); },
    restock() {
      const a = sel.asset;
      if (a.role === 'Stock') return;
      a.notes = (a.notes || '') + (a.to ? 'Previous Owner: ' + a.to + ';' : '');
      a.to = 'ICT STOCK ' + (a.role === 'Staff' ? 'STAFF' : 'STUDENT');
      a.role = 'Stock'; a.cat = '';
      notify('Asset ' + a.id + ' returned to ICT stock.');
      refresh();
    },
    holder(el) {
      sel.holder = el.dataset.key || sel.asset.to;
      sel.assetMode = 'user';
      show('userdevices', state.cur[2]);
    },
    assetmode(el) { sel.assetMode = el.dataset.mode; show('userdevices', 'assetstats'); },
    repair(el) { sel.repair = REPAIRS.find(r => String(r.id) === el.dataset.key); show('repairdetail', 'repairs'); },
    nextstep() {
      const r = sel.repair;
      if (r.stage >= 7) return;
      r.stage++;
      r.notes.push(STEP_NOTE[r.stage - 1] + ' ' + fmt(TODAY));
      notify('Repair #' + r.id + ' updated.');
      refresh();
    },
    newrepair() { sel.newRepair = true; show('repairedit', 'repairs'); },
    editrepair() { sel.newRepair = false; show('repairedit', 'repairdetail'); },
    saverepair(el, scr) {
      const f = k => $('[data-f="' + k + '"]', scr).value.trim();
      if (!f('who') || !f('device') || !f('fault')) { notify('Fill in the student or user, the device and the fault.', 'err'); return; }
      let r = sel.repair;
      if (sel.newRepair) {
        r = { id: Math.max(...REPAIRS.map(x => x.id)) + 1, entered: fmt(TODAY), notes: [] };
        REPAIRS.push(r);
      }
      Object.assign(r, { who: f('who'), year: f('year'), device: f('device'), serial: f('serial'), fault: f('fault'), quote: f('quote'), stage: +f('stage') });
      notify('Repair #' + r.id + (sel.newRepair ? ' added.' : ' saved.'));
      sel.repair = r;
      sel.newRepair = false;
      show('repairdetail', 'repairs');
    },
    sheet(el) { sel.sheet = el.dataset.mode; show('sheet', 'repair'); },
    form(el) { sel.form = el.dataset.mode; show('entry', 'account'); },
    saveform() { back(); },
    reg(el) { sel.reg = el.dataset.mode; const i = $('.scr[data-v="' + state.ver + '"][data-id="register"] [data-q]', phone); if (i) i.value = ''; show('register', 'account'); },
    account(el) { sel.account = REGISTERS[sel.reg].find(p => p.user === el.dataset.key); show('accountdetail', 'register'); },
    gen(el, scr) { $('[data-pw]', scr).textContent = 'Example-' + (1000 + Math.floor(Math.random() * 9000)); },
    pwkind(el) { $$('[data-act="pwkind"]', el.parentNode).forEach(x => x.classList.toggle('on', x === el)); },
    guide(el, scr) {
      const f = FORMS[sel.form], box = $('[data-guide]', scr);
      box.innerHTML = '<b>Account guide · ' + esc(f.who.name) + '</b>Username: ' + esc(f.who.user) + '<br>Password: ' + esc($('[data-pw]', scr).textContent) + '<br>Ready to print and hand over.';
      box.hidden = false;
    }
  };

  phone.addEventListener('click', e => {
    const scr = e.target.closest('.scr');
    const go = e.target.closest('[data-go]');
    if (go) return show(go.dataset.go, state.cur[state.ver]);
    const a = e.target.closest('[data-act]');
    if (a && ACT[a.dataset.act] && !a.disabled) ACT[a.dataset.act](a, scr);
  });
  phone.addEventListener('input', e => {
    const scr = e.target.closest('.scr'), id = scr && scr.dataset.id;
    if (e.target.matches('[data-q]') && RENDER[id]) RENDER[id](scr, +scr.dataset.v);
    if (e.target.matches('[data-overdue]')) overdue(scr);
    if (e.target.matches('[data-borrower]')) { sel.borrower = null; suggest(scr); }
  });
  phone.addEventListener('change', e => {
    const scr = e.target.closest('.scr');
    if (e.target.matches('[data-chip]')) RENDER.alldevices(scr, 2);
  });

  setVersion(2);
  portal();

  /* ---------- Portal wipe, the same one the main site uses ---------- */
  function portal() {
    function portalTo(url, x, y, light, label) {
      if (document.querySelector('.portal.go')) return;
      if (reduce) { location.href = url; return; }
      const p = document.createElement('div');
      p.className = 'portal' + (light ? ' light' : '');
      p.setAttribute('aria-hidden', 'true');
      const s = document.createElement('span');
      s.textContent = label || '';
      p.appendChild(s);
      p.style.setProperty('--x', x + 'px');
      p.style.setProperty('--y', y + 'px');
      document.body.appendChild(p);
      void p.offsetWidth;
      p.classList.add('go');
      try { sessionStorage.setItem('cc-portal', light ? 'light' : 'dark'); } catch (e) {}
      setTimeout(() => { location.href = url; }, 950);
    }

    // Arriving through a portal: start covered, then open up
    let arrived = null;
    try { arrived = sessionStorage.getItem('cc-portal'); sessionStorage.removeItem('cc-portal'); } catch (e) {}
    if (arrived && !reduce) {
      const p = document.createElement('div');
      p.className = 'portal go instant' + (arrived === 'light' ? ' light' : '');
      p.setAttribute('aria-hidden', 'true');
      p.appendChild(document.createElement('span'));
      document.body.appendChild(p);
      requestAnimationFrame(() => requestAnimationFrame(() => { p.classList.remove('instant', 'go'); }));
      setTimeout(() => p.remove(), 1000);
    }
    addEventListener('pageshow', e => { if (e.persisted) $$('.portal').forEach(p => p.remove()); });

    document.addEventListener('click', e => {
      const a = e.target.closest('a[data-portal]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      portalTo(a.href, e.clientX, e.clientY, a.dataset.portal === 'light', a.dataset.label);
    });
  }
})();
