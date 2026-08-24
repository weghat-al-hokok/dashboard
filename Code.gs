const CONFIG = {
  SPREADSHEET_ID: '1iGTOKeHfEXiE_6Mde8bQLbz7VLKek3pDRITXhr5Htg8',
};

const SHEETS = [
  'Users',
  'Clients',
  'Activity_Log',
  'Cases',
  'Assignments',
  'Notes',
  'Documents',
  'Appointments'
];

const SCHEMAS = {
  Users: ['user_id', 'username', 'full_name', 'phone', 'email', 'password_hash', 'role', 'status', 'created_at', 'updated_at', 'created_by'],
  Clients: ['client_id', 'client_code', 'full_name', 'phone', 'secondary_phone', 'email', 'national_id', 'client_type', 'address', 'city', 'case_type', 'case_description', 'source', 'status', 'assigned_lawyer_id', 'assigned_customer_service_id', 'assigned_representative_id', 'created_at', 'updated_at', 'created_by', 'last_updated_by'],
  Activity_Log: ['log_id', 'client_id', 'user_id', 'user_role', 'action_type', 'entity_type', 'entity_id', 'field_name', 'old_value', 'new_value', 'description', 'timestamp'],
  Cases: ['case_id', 'client_id', 'case_number', 'case_type', 'title', 'description', 'priority', 'status', 'customer_service_id', 'lawyer_id', 'representative_id', 'created_at', 'updated_at', 'created_by', 'updated_by'],
  Assignments: ['assignment_id', 'client_id', 'case_id', 'assigned_user_id', 'assigned_role', 'assigned_by', 'assigned_at', 'status', 'notes'],
  Notes: ['note_id', 'client_id', 'case_id', 'user_id', 'user_role', 'note_type', 'content', 'created_at'],
  Documents: ['document_id', 'client_id', 'case_id', 'file_name', 'file_type', 'file_url', 'uploaded_by', 'uploaded_by_role', 'uploaded_at', 'document_type', 'status'],
  Appointments: ['appointment_id', 'client_id', 'case_id', 'user_id', 'appointment_date', 'appointment_time', 'appointment_type', 'location', 'notes', 'status', 'created_at', 'created_by']
};

const Utils = {
  getSpreadsheet: () => SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID),
  
  getSheet: (sheetName) => Utils.getSpreadsheet().getSheetByName(sheetName),
  
  getCurrentDateTime: () => new Date().toISOString(),
  
  successResponse: (message, data = {}) => {
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      message: message,
      data: data
    })).setMimeType(ContentService.MimeType.JSON);
  },
  
  errorResponse: (message, errorCode = 'ERROR') => {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      message: message,
      errorCode: errorCode
    })).setMimeType(ContentService.MimeType.JSON);
  },
  
  generateId: (prefix, sheetName) => {
    // Find the sheet that uses this prefix to get a sequential max
    var targetSheet = null;
    for (var sn in SCHEMAS) {
      if (SCHEMAS[sn][0] && SCHEMAS[sn][0].indexOf(prefix.toLowerCase().replace('-','')) >= 0) {
        targetSheet = sn;
        break;
      }
    }
    // Map prefixes to sheet names
    var sheetMap = { 'CL': 'Clients', 'USR': 'Users', 'CAS': 'Cases', 'ASN': 'Assignments', 'NTE': 'Notes', 'LOG': 'Activity_Log', 'DOC': 'Documents', 'APT': 'Appointments' };
    var sName = sheetMap[prefix] || targetSheet;
    if (!sName) return prefix + '-000001';
    var sheet = Utils.getSheet(sName);
    if (!sheet) return prefix + '-000001';
    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) return prefix + '-000001';
    var maxNum = 0;
    for (var i = 1; i < data.length; i++) {
      var id = String(data[i][0]);
      if (id.indexOf(prefix + '-') === 0) {
        var num = parseInt(id.split('-')[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    maxNum++;
    return prefix + '-' + ('000000' + maxNum).slice(-6);
  },
  
  getSheetDataAsObjects: (sheetName) => {
    const sheet = Utils.getSheet(sheetName);
    if (!sheet) return [];
    
    const dataRange = sheet.getDataRange();
    const data = dataRange.getValues();
    if (data.length <= 1) return [];
    
    const headers = data[0];
    const rows = data.slice(1);
    
    return rows.map(row => {
      let obj = {};
      headers.forEach((header, index) => {
        obj[header] = row[index];
      });
      return obj;
    });
  },
  
  appendRowAsObject: (sheetName, dataObj) => {
    const sheet = Utils.getSheet(sheetName);
    const schema = SCHEMAS[sheetName];
    if (!sheet || !schema) return false;
    
    const row = schema.map(header => dataObj[header] !== undefined ? dataObj[header] : '');
    sheet.appendRow(row);
    return true;
  },
  
  updateRowByColValue: (sheetName, searchColName, searchValue, updateData) => {
    const sheet = Utils.getSheet(sheetName);
    const schema = SCHEMAS[sheetName];
    if (!sheet || !schema) return false;
    
    const dataRange = sheet.getDataRange();
    const data = dataRange.getValues();
    const headers = data[0];
    
    const searchColIndex = headers.indexOf(searchColName);
    if (searchColIndex === -1) return false;
    
    let rowIndex = -1;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][searchColIndex]) === String(searchValue)) {
        rowIndex = i + 1;
        break;
      }
    }
    
    if (rowIndex === -1) return false;
    
    const currentRowValues = data[rowIndex - 1];
    
    for (let key in updateData) {
      const colIndex = headers.indexOf(key);
      if (colIndex !== -1) {
        sheet.getRange(rowIndex, colIndex + 1).setValue(updateData[key]);
      }
    }
    
    return true;
  },
  
  deleteRowByColValue: (sheetName, searchColName, searchValue) => {
    const sheet = Utils.getSheet(sheetName);
    const schema = SCHEMAS[sheetName];
    if (!sheet || !schema) return false;
    
    const dataRange = sheet.getDataRange();
    const data = dataRange.getValues();
    const headers = data[0];
    
    const searchColIndex = headers.indexOf(searchColName);
    if (searchColIndex === -1) return false;
    
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][searchColIndex]) === String(searchValue)) {
        sheet.deleteRow(i + 1);
        return true;
      }
    }
    return false;
  }
};

function initializeDatabase() {
  const ss = Utils.getSpreadsheet();
  
  SHEETS.forEach(sheetName => {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      const headers = SCHEMAS[sheetName];
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#f3f3f3');
      sheet.setFrozenRows(1);
    }
  });
  
  // Create default Admin if 'admin' does not exist
  const users = Utils.getSheetDataAsObjects('Users');
  const adminExists = users.some(function(u) { return u.username === 'admin'; });
  if (!adminExists) {
    const adminData = {
      user_id: 'USR-000001',
      username: 'admin',
      full_name: 'System Admin',
      phone: '',
      email: 'admin@system.local',
      password_hash: 'admin',
      role: 'Admin',
      status: 'Active',
      created_at: Utils.getCurrentDateTime(),
      updated_at: Utils.getCurrentDateTime(),
      created_by: 'System'
    };
    Utils.appendRowAsObject('Users', adminData);
  }
  
  return true;
}

const AuditLogger = {
  log: (client_id, user_id, user_role, action_type, entity_type, entity_id, field_name, old_value, new_value, description) => {
    const logData = {
      log_id: Utils.generateId('LOG'),
      client_id: client_id || '',
      user_id: user_id || '',
      user_role: user_role || '',
      action_type: action_type,
      entity_type: entity_type,
      entity_id: entity_id || '',
      field_name: field_name || '',
      old_value: old_value || '',
      new_value: new_value || '',
      description: description || '',
      timestamp: Utils.getCurrentDateTime()
    };
    Utils.appendRowAsObject('Activity_Log', logData);
  }
};

const Auth = {
  login: (username, password) => {
    const users = Utils.getSheetDataAsObjects('Users');
    const user = users.find(u => (u.username === username || u.email === username) && u.password_hash === password && u.status === 'Active');
    
    if (!user) return null;
    
    // Remove password_hash from returned object
    var safeUser = {};
    for (var k in user) {
      if (k !== 'password_hash') safeUser[k] = user[k];
    }
    // Token: base64 of userId:timestamp
    safeUser.token = Utilities.base64Encode(safeUser.user_id + ':' + new Date().getTime());
    return safeUser;
  },
  
  validateToken: (token) => {
    if (!token) return null;
    try {
      var decoded = Utilities.newBlob(Utilities.base64Decode(token)).getDataAsString();
      var userId = decoded.split(':')[0];
      if (!userId) return null;
      var users = Utils.getSheetDataAsObjects('Users');
      var user = users.find(u => u.user_id === userId && u.status === 'Active');
      if (!user) return null;
      var safeUser = {};
      for (var k in user) {
        if (k !== 'password_hash') safeUser[k] = user[k];
      }
      return safeUser;
    } catch(e) {
      return null;
    }
  }
};

const Clients = {
  createClient: (data, source, currentUser) => {
    const existing = Utils.getSheetDataAsObjects('Clients').find(c => c.phone === data.phone);
    if (existing) {
      throw new Error('Client with this phone already exists');
    }
    
    const clientId = Utils.generateId('CL');
    const newClient = {
      client_id: clientId,
      client_code: clientId,
      full_name: data.full_name,
      phone: data.phone,
      secondary_phone: data.secondary_phone || '',
      email: data.email || '',
      national_id: data.national_id || '',
      client_type: data.client_type || '',
      address: data.address || '',
      city: data.city || '',
      case_type: data.case_type || '',
      case_description: data.case_description || '',
      source: source || 'Manual',
      status: 'New Lead',
      assigned_lawyer_id: '',
      assigned_customer_service_id: '',
      assigned_representative_id: '',
      created_at: Utils.getCurrentDateTime(),
      updated_at: Utils.getCurrentDateTime(),
      created_by: currentUser ? currentUser.user_id : 'System',
      last_updated_by: currentUser ? currentUser.user_id : 'System'
    };
    
    Utils.appendRowAsObject('Clients', newClient);
    AuditLogger.log(clientId, currentUser ? currentUser.user_id : 'System', currentUser ? currentUser.role : 'System', 'CREATE', 'Client', clientId, '', '', '', 'Client created');
    return newClient;
  },
  
  getClients: (filters, currentUser) => {
    let clients = Utils.getSheetDataAsObjects('Clients');
    
    // RBAC
    if (currentUser.role === 'Lawyer') {
      clients = clients.filter(c => c.assigned_lawyer_id === currentUser.user_id);
    } else if (currentUser.role === 'Delegate' || currentUser.role === 'Representative') {
      clients = clients.filter(c => c.assigned_representative_id === currentUser.user_id || c.created_by === currentUser.user_id);
    }
    
    // Filters
    if (filters) {
      if (filters.status) clients = clients.filter(c => c.status === filters.status);
      if (filters.search) {
        const query = filters.search.toLowerCase();
        clients = clients.filter(c => 
          String(c.full_name).toLowerCase().includes(query) || 
          String(c.phone).includes(query) ||
          String(c.client_code).toLowerCase().includes(query)
        );
      }
    }
    
    return clients.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },
  
  getClientProfile: (clientId, currentUser) => {
    const clients = Utils.getSheetDataAsObjects('Clients');
    const client = clients.find(c => c.client_id === clientId);
    if (!client) throw new Error('Client not found');
    
    // RBAC Check
    if (currentUser.role === 'Lawyer' && client.assigned_lawyer_id !== currentUser.user_id) {
       throw new Error('Unauthorized');
    }
    if ((currentUser.role === 'Delegate' || currentUser.role === 'Representative') && 
        client.assigned_representative_id !== currentUser.user_id && client.created_by !== currentUser.user_id) {
       throw new Error('Unauthorized');
    }

    const cases = Utils.getSheetDataAsObjects('Cases').filter(c => c.client_id === clientId);
    const assignments = Utils.getSheetDataAsObjects('Assignments').filter(a => a.client_id === clientId);
    const notes = Utils.getSheetDataAsObjects('Notes').filter(n => n.client_id === clientId);
    const history = Utils.getSheetDataAsObjects('Activity_Log').filter(l => l.client_id === clientId);
    const documents = Utils.getSheetDataAsObjects('Documents').filter(d => d.client_id === clientId);
    
    return {
      client,
      cases,
      assignments,
      notes,
      history,
      documents
    };
  },
  
  updateClient: (data, currentUser) => {
    const clients = Utils.getSheetDataAsObjects('Clients');
    const oldClient = clients.find(c => c.client_id === data.client_id);
    if (!oldClient) throw new Error('Client not found');
    
    // RBAC: check if user has permission to update this client
    if (currentUser.role === 'Lawyer' && oldClient.assigned_lawyer_id !== currentUser.user_id) {
      throw new Error('Unauthorized');
    }
    if ((currentUser.role === 'Delegate' || currentUser.role === 'Representative') && 
        oldClient.assigned_representative_id !== currentUser.user_id && oldClient.created_by !== currentUser.user_id) {
      throw new Error('Unauthorized');
    }
    
    const updateData = { ...data, updated_at: Utils.getCurrentDateTime(), last_updated_by: currentUser.user_id };
    delete updateData.client_id;
    
    // Log individual fields
    for (let key in data) {
      if (key !== 'client_id' && oldClient[key] !== undefined && String(oldClient[key]) !== String(data[key])) {
        AuditLogger.log(
          data.client_id, 
          currentUser.user_id, 
          currentUser.role, 
          'UPDATE', 
          'Client', 
          data.client_id, 
          key, 
          oldClient[key], 
          data[key], 
          `Updated ${key}`
        );
      }
    }
    
    Utils.updateRowByColValue('Clients', 'client_id', data.client_id, updateData);
    return true;
  },
  
  updateClientStatus: (data, currentUser) => {
    const clients = Utils.getSheetDataAsObjects('Clients');
    const oldClient = clients.find(c => c.client_id === data.client_id);
    if (!oldClient) throw new Error('Client not found');
    
    const oldStatus = oldClient.status;
    const newStatus = data.status;
    
    if (oldStatus !== newStatus) {
      Utils.updateRowByColValue('Clients', 'client_id', data.client_id, {
        status: newStatus,
        updated_at: Utils.getCurrentDateTime(),
        last_updated_by: currentUser.user_id
      });
      
      AuditLogger.log(
        data.client_id, 
        currentUser.user_id, 
        currentUser.role, 
        'STATUS_CHANGE', 
        'Client', 
        data.client_id, 
        'status', 
        oldStatus, 
        newStatus, 
        `Status changed to ${newStatus}`
      );
    }
    return true;
  },
  
  deleteClient: (clientId, currentUser) => {
    const clients = Utils.getSheetDataAsObjects('Clients');
    const client = clients.find(c => c.client_id === clientId);
    if (!client) throw new Error('Client not found');
    
    // RBAC: only admin, or the assigned lawyer/delegate can delete
    if (currentUser.role === 'Lawyer' && client.assigned_lawyer_id !== currentUser.user_id) {
      throw new Error('Unauthorized');
    }
    if ((currentUser.role === 'Delegate' || currentUser.role === 'Representative') && 
        client.assigned_representative_id !== currentUser.user_id && client.created_by !== currentUser.user_id) {
      throw new Error('Unauthorized');
    }
    
    Utils.deleteRowByColValue('Clients', 'client_id', clientId);
    AuditLogger.log(clientId, currentUser.user_id, currentUser.role, 'DELETE', 'Client', clientId, '', '', '', 'Deleted client: ' + client.full_name);
    return true;
  }
};

const Cases = {
  createCase: (data, currentUser) => {
    const caseId = Utils.generateId('CAS');
    const newCase = {
      case_id: caseId,
      client_id: data.client_id,
      case_number: data.case_number || '',
      case_type: data.case_type || '',
      title: data.title || '',
      description: data.description || '',
      priority: data.priority || 'Medium',
      status: 'Open',
      customer_service_id: data.customer_service_id || '',
      lawyer_id: data.lawyer_id || '',
      representative_id: data.representative_id || '',
      created_at: Utils.getCurrentDateTime(),
      updated_at: Utils.getCurrentDateTime(),
      created_by: currentUser.user_id,
      updated_by: currentUser.user_id
    };
    
    Utils.appendRowAsObject('Cases', newCase);
    AuditLogger.log(data.client_id, currentUser.user_id, currentUser.role, 'CREATE', 'Case', caseId, '', '', '', 'Created new case');
    return newCase;
  },
  
  getCases: (filters, currentUser) => {
    let cases = Utils.getSheetDataAsObjects('Cases');
    if (filters && filters.client_id) {
      cases = cases.filter(c => c.client_id === filters.client_id);
    }
    return cases;
  },
  
  updateCase: (data, currentUser) => {
    const updateData = { ...data, updated_at: Utils.getCurrentDateTime(), updated_by: currentUser.user_id };
    delete updateData.case_id;
    
    Utils.updateRowByColValue('Cases', 'case_id', data.case_id, updateData);
    AuditLogger.log(data.client_id || '', currentUser.user_id, currentUser.role, 'UPDATE', 'Case', data.case_id, '', '', '', 'Updated case details');
    return true;
  }
};

const Assignments = {
  assignUser: (data, currentUser) => {
    const assignmentId = Utils.generateId('ASN');
    const newAssignment = {
      assignment_id: assignmentId,
      client_id: data.client_id,
      case_id: data.case_id || '',
      assigned_user_id: data.assigned_user_id,
      assigned_role: data.assigned_role,
      assigned_by: currentUser.user_id,
      assigned_at: Utils.getCurrentDateTime(),
      status: 'Active',
      notes: data.notes || ''
    };
    
    Utils.appendRowAsObject('Assignments', newAssignment);
    
    // Also update client object
    const updatePayload = {};
    if (data.assigned_role === 'Lawyer') updatePayload.assigned_lawyer_id = data.assigned_user_id;
    if (data.assigned_role === 'Customer Service' || data.assigned_role === 'CS') updatePayload.assigned_customer_service_id = data.assigned_user_id;
    if (data.assigned_role === 'Representative' || data.assigned_role === 'Delegate') updatePayload.assigned_representative_id = data.assigned_user_id;
    
    if (Object.keys(updatePayload).length > 0) {
      Utils.updateRowByColValue('Clients', 'client_id', data.client_id, updatePayload);
    }
    
    AuditLogger.log(data.client_id, currentUser.user_id, currentUser.role, 'ASSIGN', 'Assignment', assignmentId, '', '', '', `Assigned ${data.assigned_role}`);
    return newAssignment;
  }
};

const Notes = {
  addNote: (data, currentUser) => {
    const noteId = Utils.generateId('NTE');
    const newNote = {
      note_id: noteId,
      client_id: data.client_id,
      case_id: data.case_id || '',
      user_id: currentUser.user_id,
      user_role: currentUser.role,
      note_type: data.note_type || 'General',
      content: data.content,
      created_at: Utils.getCurrentDateTime()
    };
    
    Utils.appendRowAsObject('Notes', newNote);
    AuditLogger.log(data.client_id, currentUser.user_id, currentUser.role, 'CREATE', 'Note', noteId, '', '', '', 'Added a note');
    return newNote;
  },
  
  getNotes: (clientId) => {
    const notes = Utils.getSheetDataAsObjects('Notes');
    return notes.filter(n => n.client_id === clientId).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }
};

const Appointments = {
  schedule: (data, currentUser) => {
    const apptId = Utils.generateId('APT');
    const newAppointment = {
      appointment_id: apptId,
      client_id: data.client_id,
      case_id: data.case_id || '',
      user_id: currentUser.user_id,
      appointment_date: data.appointment_date,
      appointment_time: data.appointment_time || '',
      appointment_type: data.appointment_type || 'استشارة',
      location: data.location || '',
      notes: data.notes || '',
      status: 'Scheduled',
      created_at: Utils.getCurrentDateTime(),
      created_by: currentUser.user_id
    };
    
    Utils.appendRowAsObject('Appointments', newAppointment);
    AuditLogger.log(data.client_id, currentUser.user_id, currentUser.role, 'CREATE', 'Appointment', apptId, '', '', '', 'Scheduled appointment on ' + data.appointment_date);
    return newAppointment;
  },
  
  getByClient: (clientId) => {
    return Utils.getSheetDataAsObjects('Appointments')
      .filter(a => a.client_id === clientId)
      .sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));
  },
  
  updateStatus: (data, currentUser) => {
    Utils.updateRowByColValue('Appointments', 'appointment_id', data.appointment_id, {
      status: data.status
    });
    AuditLogger.log('', currentUser.user_id, currentUser.role, 'UPDATE', 'Appointment', data.appointment_id, 'status', '', data.status, 'Updated appointment status');
    return true;
  },
  
  getMyAppointments: (currentUser) => {
    let appointments = Utils.getSheetDataAsObjects('Appointments');
    
    if (currentUser.role === 'Admin' || currentUser.role === 'Customer Service') {
      // Admin and CS see all appointments
    } else {
      // Lawyers and Delegates see only appointments for their assigned clients
      const clients = Utils.getSheetDataAsObjects('Clients');
      let myClientIds = [];
      
      if (currentUser.role === 'Lawyer') {
        myClientIds = clients.filter(c => c.assigned_lawyer_id === currentUser.user_id).map(c => c.client_id);
      } else if (currentUser.role === 'Delegate' || currentUser.role === 'Representative') {
        myClientIds = clients.filter(c => c.assigned_representative_id === currentUser.user_id || c.created_by === currentUser.user_id).map(c => c.client_id);
      }
      
      appointments = appointments.filter(a => myClientIds.includes(a.client_id));
    }
    
    // Enrich appointments with client name
    const allClients = Utils.getSheetDataAsObjects('Clients');
    appointments = appointments.map(a => {
      const client = allClients.find(c => c.client_id === a.client_id);
      return {
        ...a,
        client_name: client ? client.full_name : '',
        client_phone: client ? client.phone : '',
        case_type: client ? client.case_type : ''
      };
    });
    
    return appointments.sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));
  }
};

const Users = {
  getUsers: () => {
    const users = Utils.getSheetDataAsObjects('Users');
    return users.map(({password_hash, ...safeUser}) => safeUser);
  },
  
  createUser: (data) => {
    const userId = Utils.generateId('USR');
    const newUser = {
      user_id: userId,
      username: data.username,
      full_name: data.full_name,
      phone: data.phone || '',
      email: data.email || '',
      password_hash: data.password || '123456', 
      role: data.role,
      status: 'Active',
      created_at: Utils.getCurrentDateTime(),
      updated_at: Utils.getCurrentDateTime(),
      created_by: 'Admin'
    };
    
    Utils.appendRowAsObject('Users', newUser);
    return {
      user_id: newUser.user_id,
      username: newUser.username,
      role: newUser.role
    };
  },
  
  getLawyers: () => {
    return Users.getUsers().filter(u => u.role === 'Lawyer' && u.status === 'Active');
  },
  
  getDelegates: () => {
    return Users.getUsers().filter(u => (u.role === 'Delegate' || u.role === 'Representative') && u.status === 'Active');
  }
};

const Dashboard = {
  getAdminStats: () => {
    const clients = Utils.getSheetDataAsObjects('Clients');
    const cases = Utils.getSheetDataAsObjects('Cases');
    const users = Utils.getSheetDataAsObjects('Users');
    const logs = Utils.getSheetDataAsObjects('Activity_Log').sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    const stats = {
      totalClients: clients.length,
      newClients: clients.filter(c => c.status === 'New Lead').length,
      contacting: clients.filter(c => c.status === 'Contacting').length,
      scheduled: clients.filter(c => c.status === 'Scheduled').length,
      attended: clients.filter(c => c.status === 'Attended').length,
      quotation: clients.filter(c => c.status === 'Quotation').length,
      closedSuccess: clients.filter(c => c.status === 'Closed Successfully').length,
      closedRejected: clients.filter(c => c.status === 'Closed Rejected').length,
      totalCases: cases.length,
      activeLawyers: users.filter(u => u.role === 'Lawyer' && u.status === 'Active').length,
      activeDelegates: users.filter(u => (u.role === 'Delegate' || u.role === 'Representative') && u.status === 'Active').length,
      recentClients: clients.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 10),
      recentActivity: logs.slice(0, 20)
    };
    
    return stats;
  },
  
  getCSStats: (currentUser) => {
    const clients = Utils.getSheetDataAsObjects('Clients');
    const stats = {
      totalClients: clients.length,
      newClientsAction: clients.filter(c => c.status === 'New Lead').length,
      contacting: clients.filter(c => c.status === 'Contacting').length,
      scheduled: clients.filter(c => c.status === 'Scheduled').length,
      waitingQuotation: clients.filter(c => c.status === 'Quotation').length
    };
    return stats;
  },
  
  getDelegateStats: (currentUser) => {
    const clients = Utils.getSheetDataAsObjects('Clients').filter(c => c.created_by === currentUser.user_id || c.assigned_representative_id === currentUser.user_id);
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    const thisMonthClients = clients.filter(c => {
      const d = new Date(c.created_at);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });
    
    const converted = clients.filter(c => c.status === 'Closed Successfully').length;
    
    const stats = {
      totalSubmitted: clients.length,
      thisMonth: thisMonthClients.length,
      scheduled: clients.filter(c => c.status === 'Scheduled' || c.status === 'Attended').length,
      converted: converted,
      conversionRate: clients.length > 0 ? ((converted / clients.length) * 100).toFixed(2) + '%' : '0%'
    };
    return stats;
  },
  
  getLawyerStats: (currentUser) => {
    const assigned = Utils.getSheetDataAsObjects('Clients').filter(c => c.assigned_lawyer_id === currentUser.user_id);
    return {
      totalAssigned: assigned.length,
      assignedClients: assigned.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 20)
    };
  }
};

function doPost(e) {
  try {
    const params = JSON.parse(e.postData.contents);
    const action = params.action;
    const data = params.data || {};
    
    // Public routes - no auth required
    if (action === 'login') {
      const user = Auth.login(data.username, data.password);
      if (user) {
        // Store token and user separately for frontend
        return Utils.successResponse('Login successful', { token: user.token, user: user });
      }
      return Utils.errorResponse('اسم المستخدم أو كلمة المرور غير صحيحة', 'AUTH_FAILED');
    }
    
    if (action === 'submitContactForm') {
      try {
        // Map frontend field names (capitalized) to backend field names (lowercase)
        var clientData = {
          full_name: data.Full_Name || data.full_name || '',
          phone: data.Phone || data.phone || '',
          secondary_phone: data.Secondary_Phone || data.secondary_phone || '',
          email: data.Email || data.email || '',
          national_id: data.National_ID || data.national_id || '',
          client_type: data.Client_Type || data.client_type || 'فرد',
          case_type: data.Case_Type || data.case_type || '',
          case_description: data.Case_Description || data.case_description || '',
          address: data.Address || data.address || '',
          city: data.City || data.city || ''
        };
        
        // Validation
        if (!clientData.full_name || !clientData.phone) {
          return Utils.errorResponse('يرجى ملء جميع الحقول المطلوبة', 'VALIDATION_ERROR');
        }
        
        var newClient = Clients.createClient(clientData, data.Source || 'Website', null);
        return Utils.successResponse('تم استلام طلبك بنجاح. سيتم التواصل معك قريباً.', { clientId: newClient.client_id });
      } catch(err) {
        if (err.message && err.message.indexOf('phone already exists') >= 0) {
          return Utils.errorResponse('العميل مسجل مسبقاً بنفس رقم الجوال.', 'DUPLICATE_CLIENT');
        }
        return Utils.errorResponse(err.message || 'حدث خطأ أثناء تسجيل البيانات', 'SERVER_ERROR');
      }
    }
    
    // Auth Check for all other routes
    const token = params.token;
    const currentUser = Auth.validateToken(token);
    
    if (!currentUser) {
      return Utils.errorResponse('غير مصرح بالدخول. يرجى تسجيل الدخول مجدداً.', 'UNAUTHORIZED');
    }
    
    // Protected Actions
    switch (action) {
      case 'getClients':
        return Utils.successResponse('Clients retrieved', Clients.getClients(data, currentUser));
      
      case 'getClientProfile':
        return Utils.successResponse('Client profile retrieved', Clients.getClientProfile(data.client_id, currentUser));
      
      case 'createClient': {
        try {
          var cd = {
            full_name: data.Full_Name || data.full_name || '',
            phone: data.Phone || data.phone || '',
            email: data.Email || data.email || '',
            client_type: data.Client_Type || data.client_type || '',
            case_type: data.Case_Type || data.case_type || '',
            case_description: data.Case_Description || data.case_description || ''
          };
          var nc = Clients.createClient(cd, data.Source || 'Manual Entry', currentUser);
          return Utils.successResponse('تم إنشاء العميل بنجاح', nc);
        } catch(err) {
          if (err.message && err.message.indexOf('phone already exists') >= 0) {
            return Utils.errorResponse('العميل مسجل مسبقاً بنفس رقم الجوال.', 'DUPLICATE_CLIENT');
          }
          return Utils.errorResponse(err.message, 'SERVER_ERROR');
        }
      }
        
      case 'updateClient':
        Clients.updateClient(data, currentUser);
        return Utils.successResponse('تم تحديث بيانات العميل بنجاح');
        
      case 'updateClientStatus':
        Clients.updateClientStatus(data, currentUser);
        return Utils.successResponse('تم تحديث الحالة بنجاح');
        
      case 'createCase':
        return Utils.successResponse('تم إنشاء القضية بنجاح', Cases.createCase(data, currentUser));
        
      case 'getCases':
        return Utils.successResponse('Cases retrieved', Cases.getCases(data, currentUser));
        
      case 'updateCase':
        Cases.updateCase(data, currentUser);
        return Utils.successResponse('تم تحديث القضية بنجاح');
        
      case 'assignUser':
        return Utils.successResponse('تم التعيين بنجاح', Assignments.assignUser(data, currentUser));
        
      case 'addNote':
        return Utils.successResponse('تم إضافة الملاحظة بنجاح', Notes.addNote(data, currentUser));
        
      case 'getNotes':
        return Utils.successResponse('Notes retrieved', Notes.getNotes(data.client_id));
        
      case 'getAdminDashboard':
        return Utils.successResponse('Dashboard stats', Dashboard.getAdminStats());
        
      case 'getCSDashboard':
        return Utils.successResponse('CS Dashboard stats', Dashboard.getCSStats(currentUser));
        
      case 'getDelegateDashboard':
        return Utils.successResponse('Delegate Dashboard stats', Dashboard.getDelegateStats(currentUser));
        
      case 'getLawyerDashboard':
        return Utils.successResponse('Lawyer Dashboard stats', Dashboard.getLawyerStats(currentUser));
        
      case 'getUsers':
        if (currentUser.role !== 'Admin') return Utils.errorResponse('ليس لديك صلاحية', 'FORBIDDEN');
        return Utils.successResponse('Users retrieved', Users.getUsers());
        
      case 'createUser':
        if (currentUser.role !== 'Admin') return Utils.errorResponse('ليس لديك صلاحية', 'FORBIDDEN');
        return Utils.successResponse('تم إنشاء المستخدم بنجاح', Users.createUser(data));
        
      case 'getLawyers':
        return Utils.successResponse('Lawyers retrieved', Users.getLawyers());
        
      case 'getDelegates':
        return Utils.successResponse('Delegates retrieved', Users.getDelegates());
        
      case 'getActivityLog':
        if (currentUser.role !== 'Admin') return Utils.errorResponse('ليس لديك صلاحية', 'FORBIDDEN');
        var logs = Utils.getSheetDataAsObjects('Activity_Log').sort(function(a, b) { return new Date(b.timestamp) - new Date(a.timestamp); });
        if (data.client_id) {
          logs = logs.filter(function(l) { return l.client_id === data.client_id; });
        }
        return Utils.successResponse('Logs retrieved', logs.slice(0, 100));
        
      case 'deleteClient':
        if (!['Admin', 'Customer Service', 'Lawyer', 'Delegate', 'Representative'].includes(currentUser.role)) {
          return Utils.errorResponse('ليس لديك صلاحية', 'FORBIDDEN');
        }
        try {
          Clients.deleteClient(data.client_id, currentUser);
          return Utils.successResponse('تم حذف العميل بنجاح');
        } catch(err) {
          return Utils.errorResponse(err.message, 'ERROR');
        }
        
      case 'scheduleAppointment':
        return Utils.successResponse('تم جدولة الموعد بنجاح', Appointments.schedule(data, currentUser));
        
      case 'getAppointments':
        return Utils.successResponse('Appointments retrieved', Appointments.getByClient(data.client_id));
        
      case 'getMyAppointments':
        return Utils.successResponse('Appointments retrieved', Appointments.getMyAppointments(currentUser));
        
      case 'updateAppointmentStatus':
        Appointments.updateStatus(data, currentUser);
        return Utils.successResponse('تم تحديث حالة الموعد');

      default:
        return Utils.errorResponse('إجراء غير معروف: ' + action, 'UNKNOWN_ACTION');
    }
    
  } catch (err) {
    return Utils.errorResponse(err.message || 'خطأ في الخادم', 'SERVER_ERROR');
  }
}

function doGet(e) {
  if (e.parameter.init === 'true') {
    try {
      initializeDatabase();
      return Utils.successResponse('Database initialized successfully');
    } catch (err) {
      return Utils.errorResponse(err.message, 'INIT_ERROR');
    }
  }
  return Utils.successResponse('API is running', { timestamp: Utils.getCurrentDateTime() });
}
