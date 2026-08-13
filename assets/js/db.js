/* ===================================================================
   db.js — localStorage "database" for the Barangay Malitbog RMS
   All data is stored client-side under the key BRGY_DB_KEY.
   =================================================================== */

const BRGY_DB_KEY = 'brgy_malitbog_db_v1';

const DB = {

  _read(){
    const raw = localStorage.getItem(BRGY_DB_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  _write(data){
    localStorage.setItem(BRGY_DB_KEY, JSON.stringify(data));
  },

  init(){
    if(this._read()) return;
    const seed = {
      users: [
        { id:'U-ADMIN', role:'admin', name:'Barangay Administrator', email:'admin@gmail.com', password:'admin123', photo:null, createdAt: nowISO() },
        { id:'U-COADMIN', role:'co-admin', name:'Juana Dela Cruz', email:'coadmin@gmail.com', password:'coadmin123', photo:null, createdAt: nowISO() }
      ],
      residents: [
        { id:'RES-1001', firstName:'Pedro', middleName:'Santos', lastName:'Ramirez', suffix:'', birthdate:'1985-04-12', gender:'Male', civilStatus:'Married', contact:'09171234567', address:'Purok 1, Malitbog, Southern Leyte', occupation:'Fisherman', idType:'PhilSystem ID (National ID)', idNumber:'1234-5678-9012', idImage:null, photo:null, status:'active', dateRegistered: nowISO(), registeredBy:'admin' },
        { id:'RES-1002', firstName:'Maria', middleName:'Luna', lastName:'Santos', suffix:'', birthdate:'1990-08-22', gender:'Female', civilStatus:'Single', contact:'09201234567', address:'Purok 2, Malitbog, Southern Leyte', occupation:'Teacher', idType:"Driver's License", idNumber:'N01-23-456789', idImage:null, photo:null, status:'active', dateRegistered: nowISO(), registeredBy:'admin' },
        { id:'RES-1003', firstName:'Jose', middleName:'Reyes', lastName:'Villanueva', suffix:'Jr.', birthdate:'1998-01-30', gender:'Male', civilStatus:'Single', contact:'09181234567', address:'Purok 3, Malitbog, Southern Leyte', occupation:'Student', idType:'UMID', idNumber:'CR-1234-5678900-1', idImage:null, photo:null, status:'active', dateRegistered: nowISO(), registeredBy:'co-admin', approvalStatus:'approved' },
        { id:'RES-1004', firstName:'Ana', middleName:'Cruz', lastName:'Bautista', suffix:'', birthdate:'2001-11-05', gender:'Female', civilStatus:'Single', contact:'09221234567', address:'Purok 4, Malitbog, Southern Leyte', occupation:'Store Owner', idType:'Postal ID', idNumber:'PID-778899', idImage:null, photo:null, status:'active', dateRegistered: nowISO(), registeredBy:'admin' }
      ],
      inventory: [
        { id:'INV-2001', itemName:'Plastic Chairs (Monoblock)', category:'Furniture & Fixtures', quantity:50, unit:'pcs', unitPrice:250, supplier:'ABC Hardware Malitbog', receiptImage:null, datePurchased:'2026-06-10', addedBy:'admin', notes:'For barangay hall function room' },
        { id:'INV-2002', itemName:'Bond Paper (A4, 500 sheets)', category:'Office Supplies', quantity:20, unit:'ream', unitPrice:220, supplier:'Southern Leyte Bookstore', receiptImage:null, datePurchased:'2026-07-02', addedBy:'admin', notes:'' },
        { id:'INV-2003', itemName:'First Aid Kits', category:'Medical & Health', quantity:10, unit:'set', unitPrice:850, supplier:'MedSupply PH', receiptImage:null, datePurchased:'2026-07-18', addedBy:'co-admin', notes:'For evacuation center' }
      ],
      announcements: [
        { id:'ANN-3001', title:'Free Anti-Rabies Vaccination for Pets', category:'news', content:'The Barangay, in partnership with the Municipal Veterinary Office, will conduct a free anti-rabies vaccination drive for dogs and cats. Bring your pets to the Barangay Covered Court.', image:null, status:'approved', createdBy:'admin', createdByRole:'admin', dateCreated: nowISO(), datePosted: nowISO() },
        { id:'ANN-3002', title:'Relief Assistance for Typhoon-Affected Families', category:'assistance', content:'Relief goods including rice, canned goods, and hygiene kits are now available for distribution to families affected by the recent typhoon. Please proceed to the Barangay Hall with a valid ID.', image:null, status:'approved', createdBy:'admin', createdByRole:'admin', dateCreated: nowISO(), datePosted: nowISO() },
        { id:'ANN-3003', title:'Quarterly Peace and Order Report', category:'report', content:'The Barangay Peace and Order Council presents its quarterly report: zero major incidents recorded, 12 minor disputes settled through mediation, and 3 community patrols conducted weekly.', image:null, status:'approved', createdBy:'admin', createdByRole:'admin', dateCreated: nowISO(), datePosted: nowISO() }
      ],
      skOfficials: [
        { id:'SK-4001', residentId:'RES-1003', position:'SK Chairperson', status:'elected', termStart:'2023-01-01', termEnd:'2026-12-31' }
      ],
      barangayOfficials: [
        { id:'BO-5001', residentId:'RES-1001', position:'Punong Barangay (Chairperson)', status:'elected', termStart:'2023-01-01', termEnd:'2026-12-31' },
        { id:'BO-5002', residentId:'RES-1002', position:'Barangay Kagawad', status:'elected', termStart:'2023-01-01', termEnd:'2026-12-31' }
      ],
      files: [
        { id:'FIL-6001', title:'Barangay Clearance', description:'Official clearance certifying good standing in the barangay. Required for employment, business permits, and other transactions.', category:'Clearance', fileData:null, fileName:'barangay-clearance-template.pdf', status:'approved', uploadedBy:'admin', dateUploaded: nowISO() },
        { id:'FIL-6002', title:'Certificate of Indigency', description:'Certifies that the resident belongs to a low-income household, used for medical, scholarship, or legal assistance applications.', category:'Certificate', fileData:null, fileName:'certificate-of-indigency-template.pdf', status:'approved', uploadedBy:'admin', dateUploaded: nowISO() },
        { id:'FIL-6003', title:'Business Permit Application Form', description:'Application form required prior to securing a barangay business clearance.', category:'Form', fileData:null, fileName:'business-permit-application.pdf', status:'approved', uploadedBy:'admin', dateUploaded: nowISO() }
      ],
      scannedIds: [],
      messages: [
        { id:'MSG-7001', name:'Ricardo Manalo', contact:'09171112222', subject:'Barangay ID renewal', message:'Good day! I would like to ask about the requirements for renewing my Barangay ID. Thank you.', status:'unread', reply:'', date: nowISO() }
      ],
      activityLog: [
        { id:'LOG-1', text:'System initialized with default records.', by:'system', date: nowISO() }
      ]
    };
    this._write(seed);
  },

  get(collection){
    const data = this._read() || {};
    return data[collection] || [];
  },
  set(collection, arr){
    const data = this._read() || {};
    data[collection] = arr;
    this._write(data);
  },
  add(collection, item){
    const arr = this.get(collection);
    arr.unshift(item);
    this.set(collection, arr);
    return item;
  },
  update(collection, id, patch){
    const arr = this.get(collection);
    const idx = arr.findIndex(x=>x.id===id);
    if(idx>-1){ arr[idx] = {...arr[idx], ...patch}; this.set(collection, arr); return arr[idx]; }
    return null;
  },
  remove(collection, id){
    const arr = this.get(collection).filter(x=>x.id!==id);
    this.set(collection, arr);
  },
  find(collection, id){
    return this.get(collection).find(x=>x.id===id) || null;
  },
  log(text, by){
    this.add('activityLog', {id:genId('LOG'), text, by: by||'system', date: nowISO()});
  }
};

DB.init();
