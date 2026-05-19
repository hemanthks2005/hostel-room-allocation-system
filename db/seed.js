const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'hostel.db');

// Initialize the database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    return console.error('Error opening database', err.message);
  }
  console.log('Connected to the SQLite database for seeding.');
});

// Use serialize to ensure statements run in sequence
db.serialize(() => {
  console.log('Step 1: Dropping and Recreating tables...');

  // 1. Create Tables
  const createAdminTable = `
    CREATE TABLE IF NOT EXISTS ADMINISTRATOR (
      admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
      fname TEXT NOT NULL,
      lname TEXT NOT NULL,
      mob_no TEXT NOT NULL,
      password TEXT NOT NULL 
    );
  `;

  const createHostelTable = `
    CREATE TABLE IF NOT EXISTS HOSTEL (
      hostel_id INTEGER PRIMARY KEY AUTOINCREMENT,
      hostel_name TEXT NOT NULL UNIQUE
    );
  `;

  const createRoomTable = `
    CREATE TABLE IF NOT EXISTS ROOM (
      room_id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_no INTEGER NOT NULL,
      capacity INTEGER NOT NULL,
      hostel_id INTEGER,
      FOREIGN KEY (hostel_id) REFERENCES HOSTEL (hostel_id) ON DELETE CASCADE
    );
  `;

  const createStudentTable = `
    CREATE TABLE IF NOT EXISTS STUDENT (
      student_id TEXT PRIMARY KEY,
      fname TEXT NOT NULL,
      lname TEXT NOT NULL,
      mob_no TEXT NOT NULL,
      year_of_study INTEGER NOT NULL,
      password TEXT NOT NULL,
      status TEXT DEFAULT 'PENDING',
      room_id INTEGER,
      FOREIGN KEY (room_id) REFERENCES ROOM (room_id) ON DELETE SET NULL
    );
  `;

  const createVisitorTable = `
    CREATE TABLE IF NOT EXISTS VISITOR (
      visitor_id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_name TEXT NOT NULL,
      in_time DATETIME NOT NULL,
      out_time DATETIME,
      student_id TEXT,
      FOREIGN KEY (student_id) REFERENCES STUDENT (student_id) ON DELETE CASCADE
    );
  `;

  // Run table creation (Dropping old ones first for clean state with schema change)
  db.run("DROP TABLE IF EXISTS VISITOR");
  db.run("DROP TABLE IF EXISTS STUDENT");
  db.run("DROP TABLE IF EXISTS ROOM");
  db.run("DROP TABLE IF EXISTS HOSTEL");
  db.run("DROP TABLE IF EXISTS ADMINISTRATOR");

  db.run(createAdminTable);
  db.run(createHostelTable);
  db.run(createRoomTable);
  db.run(createStudentTable);
  db.run(createVisitorTable, (err) => {
      if (err) {
          console.error("An error occurred during table creation.", err.message);
          return db.close(); 
      }
      console.log('Tables created.');
      seedData(); 
  });

});

function seedData() {
    console.log('Step 2: Seeding data...');
    
    // Seed Administrator
    const adminSql = "INSERT INTO ADMINISTRATOR (fname, lname, mob_no, password) VALUES ('Admin', 'User', '1234567890', 'admin123')";
    db.run(adminSql);

    // Seed Hostels
    const hostels = [
      { name: 'Alpha Hostel' },
      { name: 'Beta Hostel' }
    ];
    const hostelSql = "INSERT INTO HOSTEL (hostel_name) VALUES (?)";
    const hostelStmt = db.prepare(hostelSql);
    hostels.forEach(h => hostelStmt.run(h.name));
    hostelStmt.finalize();

    // Seed Rooms
    const rooms = [
      { no: 101, capacity: 2, hostel_id: 1 },
      { no: 102, capacity: 2, hostel_id: 1 },
      { no: 201, capacity: 2, hostel_id: 2 }
    ];
    const roomSql = "INSERT INTO ROOM (room_no, capacity, hostel_id) VALUES (?, ?, ?)";
    const roomStmt = db.prepare(roomSql);
    rooms.forEach(r => roomStmt.run(r.no, r.capacity, r.hostel_id));
    roomStmt.finalize();

    // Seed Students (Some approved, some pending)
    const students = [
      { id: 'S101', fname: 'John', lname: 'Doe', mob: '1112223333', year: 2, password: 'password123', status: 'APPROVED', room_id: 1 },
      { id: 'S102', fname: 'Jane', lname: 'Smith', mob: '4445556666', year: 3, password: 'password123', status: 'PENDING', room_id: null },
      { id: 'S103', fname: 'Peter', lname: 'Jones', mob: '7778889999', year: 1, password: 'password123', status: 'PENDING', room_id: null }
    ];
    const studentSql = "INSERT INTO STUDENT (student_id, fname, lname, mob_no, year_of_study, password, status, room_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    const studentStmt = db.prepare(studentSql);
    students.forEach(s => studentStmt.run(s.id, s.fname, s.lname, s.mob, s.year, s.password, s.status, s.room_id));
    studentStmt.finalize(closeDb);
}

function closeDb() {
    db.close((err) => {
      if (err) {
        return console.error(err.message);
      }
      console.log('Seeding complete. Closed the database connection.');
    });
}