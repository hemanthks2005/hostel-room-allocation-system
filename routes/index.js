const express = require('express');
const router = express.Router();
const db = require('../db/database');

// Middleware to check if admin is logged in
function isAuthenticated(req, res, next) {
  if (req.session.admin) {
    return next();
  }
  res.redirect('/login');
}

// Middleware to check if either admin or student is logged in
function isUserAuthenticated(req, res, next) {
  if (req.session.admin || req.session.student) {
    return next();
  }
  res.redirect('/student-login');
}

// GET / - Public Landing Page
router.get('/', (req, res) => {
  const sql = "SELECT * FROM STUDENT WHERE status = 'APPROVED'";
  db.all(sql, [], (err, students) => {
    res.render('landing', { title: 'Welcome to Hostel Management', students: students || [], message: req.query.message, error: req.query.error });
  });
});

// GET /dashboard - Admin Dashboard
router.get('/dashboard', isAuthenticated, (req, res) => {
  res.render('index', { title: 'Admin Dashboard', user: req.session.admin, role: 'admin' });
});

// GET /login - Admin Login
router.get('/login', (req, res) => {
  res.render('login', { title: 'Admin Login', error: null });
});

// GET /student-login
router.get('/student-login', (req, res) => {
  res.render('student-login', { title: 'Student Login', error: null });
});

// GET /register - Student Registration
router.get('/register', (req, res) => {
  res.render('register', { title: 'Student Registration', error: null });
});

// POST /register
router.post('/register', (req, res) => {
  const { student_id, fname, lname, mob_no, year_of_study, password } = req.body;

  // Basic Server-side validation
  const mobPattern = /^[0-9]{10}$/;
  const pwdPattern = /(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[@$!%*?&]).{8,}/;

  if (!mobPattern.test(mob_no)) {
    return res.render('register', { title: 'Student Registration', error: 'Please enter a valid 10-digit mobile number.' });
  }

  if (!pwdPattern.test(password)) {
    return res.render('register', { title: 'Student Registration', error: 'Password must be at least 8 characters, include uppercase, lowercase, numbers and symbols.' });
  }

  // Check if student_id already exists
  db.get("SELECT student_id FROM STUDENT WHERE student_id = ?", [student_id], (err, row) => {
    if (row) {
      return res.render('register', { title: 'Student Registration', error: 'Student ID already exists. Please choose another.' });
    }

    const sql = 'INSERT INTO STUDENT (student_id, fname, lname, mob_no, year_of_study, password, status) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.run(sql, [student_id, fname, lname, mob_no, year_of_study, password, 'PENDING'], (err) => {
      if (err) {
        console.error(err.message);
        return res.render('register', { title: 'Student Registration', error: 'Registration failed. Please try again.' });
      }
      res.redirect('/student-login?message=Registration successful! Your account is pending admin approval.');
    });
  });
});

// POST /login (Admin)
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const sql = 'SELECT * FROM ADMINISTRATOR WHERE fname = ? AND password = ?';
  db.get(sql, [username, password], (err, admin) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    if (admin) {
      req.session.admin = admin;
      res.redirect('/dashboard');
    } else {
      res.render('login', { title: 'Admin Login', error: 'Invalid username or password' });
    }
  });
});

// POST /student-login
router.post('/student-login', (req, res) => {
  const { student_id, password } = req.body;
  const sql = 'SELECT * FROM STUDENT WHERE student_id = ? AND password = ?';
  db.get(sql, [student_id, password], (err, student) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    if (student) {
      if (student.status === 'PENDING') {
        return res.render('student-login', { title: 'Student Login', error: 'Your account is still pending admin approval.' });
      } else if (student.status === 'REJECTED') {
        return res.render('student-login', { title: 'Student Login', error: 'Your application was rejected.' });
      }
      req.session.student = student;
      res.redirect('/students/dashboard');
    } else {
      res.render('student-login', { title: 'Student Login', error: 'Invalid credentials' });
    }
  });
});

// GET /logout
router.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.redirect('/');
    }
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
});

router.isAuthenticated = isAuthenticated;
router.isUserAuthenticated = isUserAuthenticated;
module.exports = router;