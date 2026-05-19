const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { isAuthenticated } = require('./index');

// GET /visitors - Display all visitors (Admin only)
router.get('/', isAuthenticated, (req, res) => {
  const sql = `
    SELECT v.visitor_id, v.visitor_name, v.in_time, v.out_time, s.fname, s.lname, r.room_no, h.hostel_name
    FROM VISITOR v
    JOIN STUDENT s ON v.student_id = s.student_id
    LEFT JOIN ROOM r ON s.room_id = r.room_id
    LEFT JOIN HOSTEL h ON r.hostel_id = h.hostel_id
    ORDER BY v.in_time DESC;
  `;
  db.all(sql, [], (err, visitors) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.render('visitors', { title: 'Visitors', visitors: visitors });
  });
});

// GET /visitors/add - Display form to add a new visitor (Admin only)
router.get('/add', isAuthenticated, (req, res) => {
    db.all("SELECT student_id, fname, lname FROM STUDENT", [], (err, students) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send("Server error");
        }
        res.render('add-visitor', { title: 'Add Visitor', students: students });
    });
});

// POST /visitors/add - Add a new visitor (Publicly accessible from landing page or Admin)
router.post('/add', (req, res) => {
  let { visitor_name, in_time, out_time, student_id } = req.body;

  // Set current time if in_time is missing
  if (!in_time) {
      const now = new Date();
      // Format as YYYY-MM-DDTHH:mm for consistency with datetime-local
      in_time = now.getFullYear() + '-' + 
                String(now.getMonth() + 1).padStart(2, '0') + '-' + 
                String(now.getDate()).padStart(2, '0') + 'T' + 
                String(now.getHours()).padStart(2, '0') + ':' + 
                String(now.getMinutes()).padStart(2, '0');
  }

  // Validate dates
  if (out_time && new Date(out_time) < new Date(in_time)) {
    if (req.session.admin) {
        db.all("SELECT student_id, fname, lname FROM STUDENT", [], (err, students) => {
            return res.render('add-visitor', {
                title: 'Add Visitor',
                students: students,
                error: 'Out time cannot be before In time.',
                visitor: { visitor_name, in_time, out_time, student_id }
            });
        });
    } else {
        return res.redirect('/?error=Out time cannot be before In time.');
    }
    return;
  }

  const sql = 'INSERT INTO VISITOR (visitor_name, in_time, out_time, student_id) VALUES (?, ?, ?, ?)';
  db.run(sql, [visitor_name, in_time, out_time || null, student_id], function(err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    if (req.session.admin) {
        res.redirect('/visitors');
    } else {
        res.redirect('/?message=Visitor registration successful!');
    }
  });
});

// GET /visitors/checkout/:id - Quickly set out-time to current time (Admin only)
router.get('/checkout/:id', isAuthenticated, (req, res) => {
    const visitorId = req.params.id;
    const now = new Date();
    const out_time = now.getFullYear() + '-' + 
                    String(now.getMonth() + 1).padStart(2, '0') + '-' + 
                    String(now.getDate()).padStart(2, '0') + 'T' + 
                    String(now.getHours()).padStart(2, '0') + ':' + 
                    String(now.getMinutes()).padStart(2, '0');
    
    const sql = `UPDATE VISITOR SET out_time = ? WHERE visitor_id = ? AND out_time IS NULL`;
    db.run(sql, [out_time, visitorId], function(err) {
      if (err) {
        console.error(err.message);
        return res.status(500).send("Server error");
      }
      res.redirect('/visitors');
    });
});

// GET /visitors/edit/:id - Display form to edit a visitor (Admin only)
router.get('/edit/:id', isAuthenticated, (req, res) => {
    const visitorSql = 'SELECT * FROM VISITOR WHERE visitor_id = ?';
    const studentSql = 'SELECT student_id, fname, lname FROM STUDENT';
    db.get(visitorSql, [req.params.id], (err, visitor) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send("Server error");
        }
        db.all(studentSql, [], (err, students) => {
            if (err) {
                console.error(err.message);
                return res.status(500).send("Server error");
            }
            res.render('edit-visitor', { title: 'Edit Visitor', visitor: visitor, students: students });
        });
    });
});

// POST /visitors/edit/:id - Update a visitor (Admin only)
router.post('/edit/:id', isAuthenticated, (req, res) => {
  const visitorId = req.params.id;
  const { visitor_name, in_time, out_time, student_id } = req.body;

  const sql = `UPDATE VISITOR SET visitor_name = ?, in_time = ?, out_time = ?, student_id = ? WHERE visitor_id = ?`;
  db.run(sql, [visitor_name, in_time, out_time || null, student_id, visitorId], function(err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.redirect('/visitors');
  });
});

// GET /visitors/delete/:id - Delete a visitor (Admin only)
router.get('/delete/:id', isAuthenticated, (req, res) => {
  const sql = 'DELETE FROM VISITOR WHERE visitor_id = ?';
  db.run(sql, [req.params.id], function(err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.redirect('/visitors');
  });
});

module.exports = router;