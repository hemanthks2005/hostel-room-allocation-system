
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const isAuthenticated = require('./index').isAuthenticated;

// Use authentication middleware for all hostel routes
router.use(isAuthenticated);

// GET /hostels - Display all hostels
router.get('/', (req, res) => {
  const sql = `
    SELECT
      H.hostel_id,
      H.hostel_name,
      (SELECT COUNT(*) FROM ROOM WHERE ROOM.hostel_id = H.hostel_id) AS no_of_rooms,
      (SELECT COUNT(S.student_id) FROM STUDENT S JOIN ROOM R ON S.room_id = R.room_id WHERE R.hostel_id = H.hostel_id) AS no_of_students
    FROM HOSTEL H
    ORDER BY H.hostel_name`;
  db.all(sql, [], (err, hostels) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.render('hostels', { title: 'Hostels', hostels: hostels });
  });
});

// GET /hostels/add - Display form to add a new hostel
router.get('/add', (req, res) => {
  res.render('add-hostel', { title: 'Add Hostel' });
});

// POST /hostels/add - Add a new hostel
router.post('/add', (req, res) => {
  const { hostel_name } = req.body;
  const sql = 'INSERT INTO HOSTEL (hostel_name) VALUES (?)';
  db.run(sql, [hostel_name], function(err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.redirect('/hostels');
  });
});

// GET /hostels/edit/:id - Display form to edit a hostel
router.get('/edit/:id', (req, res) => {
    const sql = 'SELECT * FROM HOSTEL WHERE hostel_id = ?';
    db.get(sql, [req.params.id], (err, hostel) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send("Server error");
        }
        res.render('edit-hostel', { title: 'Edit Hostel', hostel: hostel });
    });
});

// POST /hostels/edit/:id - Update a hostel
router.post('/edit/:id', (req, res) => {
  const { hostel_name } = req.body;
  const sql = `UPDATE HOSTEL SET hostel_name = ? WHERE hostel_id = ?`;
  db.run(sql, [hostel_name, req.params.id], function(err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.redirect('/hostels');
  });
});

// GET /hostels/delete/:id - Delete a hostel
router.get('/delete/:id', (req, res) => {
  const sql = 'DELETE FROM HOSTEL WHERE hostel_id = ?';
  db.run(sql, [req.params.id], function(err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.redirect('/hostels');
  });
});

module.exports = router;
