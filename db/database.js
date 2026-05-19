const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'hostel.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    createTables();
  }
});

function createTables() {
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

  db.serialize(() => {
    db.run(createAdminTable);
    db.run(createHostelTable);
    db.run(createRoomTable);
    db.run(createStudentTable);
    db.run(createVisitorTable);
  });
}

function getAvailableRoomsAndCurrent(currentRoomId, callback) {
  const sql = `
    SELECT
        r.room_id,
        r.room_no,
        r.capacity,
        h.hostel_name,
        COUNT(s.student_id) AS current_occupancy
    FROM ROOM r
    JOIN HOSTEL h ON r.hostel_id = h.hostel_id
    LEFT JOIN STUDENT s ON r.room_id = s.room_id AND s.status = 'APPROVED'
    GROUP BY r.room_id, r.room_no, r.capacity, h.hostel_name
    HAVING current_occupancy < r.capacity OR r.room_id = ?
    ORDER BY h.hostel_name, r.room_no;
  `;
  db.all(sql, [currentRoomId], callback);
}

function checkUniqueRoomNo(hostelId, roomNo, excludeRoomId, callback) {
  let sql = `SELECT COUNT(*) AS count FROM ROOM WHERE hostel_id = ? AND room_no = ?`;
  let params = [hostelId, roomNo];
  if (excludeRoomId) {
    sql += ` AND room_id != ?`;
    params.push(excludeRoomId);
  }
  db.get(sql, params, callback);
}

module.exports = db;
module.exports.getAvailableRoomsAndCurrent = getAvailableRoomsAndCurrent;
module.exports.checkUniqueRoomNo = checkUniqueRoomNo;