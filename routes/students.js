const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { isAuthenticated, isUserAuthenticated } = require('./index');

// GET /students/dashboard - Student-specific dashboard
router.get('/dashboard', isUserAuthenticated, (req, res) => {
  if (!req.session.student) return res.redirect('/student-login');

  const studentId = req.session.student.student_id;
  const sql = `
    SELECT s.*, r.room_no, h.hostel_name, h.hostel_id
    FROM STUDENT s
    LEFT JOIN ROOM r ON s.room_id = r.room_id
    LEFT JOIN HOSTEL h ON r.hostel_id = h.hostel_id
    WHERE s.student_id = ?;
  `;
  db.get(sql, [studentId], (err, student) => {
    if (err) return res.status(500).send("Server error");
    db.all('SELECT * FROM HOSTEL', [], (err, hostels) => {
      res.render('student-dashboard', { title: 'Student Dashboard', student: student, hostels: hostels, message: req.query.message, error: req.query.error });
    });
  });
});

// Admin only routes
router.use(isAuthenticated);

// GET /students - Display all APPROVED students
router.get('/', (req, res) => {
  const sql = `
    SELECT s.student_id, s.fname, s.lname, s.mob_no, s.year_of_study, r.room_no, h.hostel_name
    FROM STUDENT s
    LEFT JOIN ROOM r ON s.room_id = r.room_id
    LEFT JOIN HOSTEL h ON r.hostel_id = h.hostel_id
    WHERE s.status = 'APPROVED'
    ORDER BY s.fname, s.lname;
  `;
  db.all(sql, [], (err, students) => {
    if (err) return res.status(500).send("Server error");
    res.render('students', { title: 'Approved Students', students: students });
  });
});

// GET /students/applications - View pending registrations
router.get('/applications', (req, res) => {
  const sql = "SELECT * FROM STUDENT WHERE status = 'PENDING' ORDER BY student_id";
  db.all(sql, [], (err, applications) => {
    if (err) return res.status(500).send("Server error");
    res.render('applications', { title: 'Pending Applications', applications: applications });
  });
});

// POST /students/approve/:id
router.post('/approve/:id', (req, res) => {
  const studentId = req.params.id;
  
  // Logic: Find vacancy and allocate
  const findRoomSql = `
    SELECT r.room_id, r.room_no, h.hostel_name
    FROM ROOM r
    JOIN HOSTEL h ON r.hostel_id = h.hostel_id
    LEFT JOIN STUDENT s ON r.room_id = s.room_id AND s.status = 'APPROVED'
    GROUP BY r.room_id
    HAVING COUNT(s.student_id) < r.capacity
    LIMIT 1;
  `;
  
  db.get(findRoomSql, [], (err, room) => {
    if (err) return res.status(500).send("Server error");
    if (!room) return res.redirect('/students/applications?error=No vacancy available in any hostel.');
    
    db.run("UPDATE STUDENT SET status = 'APPROVED', room_id = ? WHERE student_id = ?", [room.room_id, studentId], (err) => {
      if (err) return res.status(500).send("Server error");
      res.redirect('/students/applications?message=Student approved and allocated to ' + room.hostel_name + ' Room ' + room.room_no);
    });
  });
});

// POST /students/reject/:id
router.post('/reject/:id', (req, res) => {
  db.run("UPDATE STUDENT SET status = 'REJECTED' WHERE student_id = ?", [req.params.id], (err) => {
    if (err) return res.status(500).send("Server error");
    res.redirect('/students/applications?message=Application rejected.');
  });
});

// Rest of CRUD... (Add/Edit/Delete restricted to APPROVED)
router.get('/add', (req, res) => {
    res.render('add-student', { title: 'Add New Student', error: null });
});

router.post('/add', (req, res) => {
    const { fname, lname, mob_no, year_of_study } = req.body;
    
    // Server-side validation
    const mobPattern = /^[0-9]{10}$/;
    if (!mobPattern.test(mob_no)) {
        return res.render('add-student', { title: 'Add New Student', error: 'Please enter a valid 10-digit mobile number.' });
    }
    
    // Use a default student_id for manual admin adds if not provided (e.g. STU + current time)
    const student_id = 'STU' + Date.now();
    
    db.run(`INSERT INTO STUDENT (student_id, fname, lname, mob_no, year_of_study, status) VALUES (?, ?, ?, ?, ?, 'APPROVED')`, 
        [student_id, fname, lname, mob_no, year_of_study], (err) => {
        if (err) {
            console.error(err.message);
            return res.render('add-student', { title: 'Add New Student', error: 'Failed to add student.' });
        }
        res.redirect('/students');
    });
});

router.get('/edit/:id', (req, res) => {
    db.get('SELECT * FROM STUDENT WHERE student_id = ?', [req.params.id], (err, student) => {
        if (!student) return res.status(404).send("Student not found");
        db.getAvailableRoomsAndCurrent(student.room_id, (err, rooms) => {
            res.render('edit-student', { title: 'Edit Student', student: student, rooms: rooms, error: null });
        });
    });
});

router.post('/edit/:id', (req, res) => {
  const { fname, lname, mob_no, year_of_study, room_id } = req.body;
  
  // Server-side validation
  const mobPattern = /^[0-9]{10}$/;
  if (!mobPattern.test(mob_no)) {
      // We need to re-render with error, but we need the student and rooms data
      db.get('SELECT * FROM STUDENT WHERE student_id = ?', [req.params.id], (err, student) => {
          db.getAvailableRoomsAndCurrent(student.room_id, (err, rooms) => {
              return res.render('edit-student', { title: 'Edit Student', student: {...student, fname, lname, mob_no, year_of_study, room_id}, rooms, error: 'Please enter a valid 10-digit mobile number.' });
          });
      });
      return;
  }
  
  db.run(`UPDATE STUDENT SET fname = ?, lname = ?, mob_no = ?, year_of_study = ?, room_id = ? WHERE student_id = ?`, 
    [fname, lname, mob_no, year_of_study, room_id, req.params.id], () => res.redirect('/students'));
});

router.get('/delete/:id', (req, res) => {
  db.run('DELETE FROM STUDENT WHERE student_id = ?', [req.params.id], () => res.redirect('/students'));
});

module.exports = router;