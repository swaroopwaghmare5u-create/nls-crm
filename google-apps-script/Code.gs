/**
 * NLS CRM — Google Drive Backend (Google Apps Script Web App)
 *
 * Stores all student/admin accounts and quiz submissions in a Google Sheet
 * named "NLS CRM Database" inside YOUR own Google Drive.
 *
 * Setup (2 minutes):
 * 1. Open https://script.google.com -> New project
 * 2. Delete default code, paste this entire file, and press Ctrl+S (Save)
 * 3. Click Deploy -> New deployment
 * 4. Type: Web app | Execute as: Me | Who has access: Anyone
 * 5. Click Deploy -> Authorize access (Advanced -> Go to project -> Allow)
 * 6. Copy the Web App URL (ends with /exec) and paste it into:
 *    NLS CRM -> Settings -> Google Drive Database -> Save & Connect
 *    (or send it to commit into public/config.js so students connect automatically!)
 */

var ADMIN_INVITE_CODE = '2026';
var DB_NAME = 'NLS CRM Database';

function getDB_() {
  var props = PropertiesService.getScriptProperties();
  var fileId = props.getProperty('NLS_CRM_SHEET_ID');
  var ss = null;

  if (fileId) {
    try {
      ss = SpreadsheetApp.openById(fileId);
    } catch (err) {
      ss = null;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create(DB_NAME);
    props.setProperty('NLS_CRM_SHEET_ID', ss.getId());
  }

  var usersSheet = ss.getSheetByName('Users');
  if (!usersSheet) {
    usersSheet = ss.insertSheet('Users');
    usersSheet.appendRow(['ID', 'Name', 'Email', 'Role', 'Salt', 'PasswordHash', 'CreatedAt']);
    usersSheet.setFrozenRows(1);
  }

  var resultsSheet = ss.getSheetByName('QuizResults');
  if (!resultsSheet) {
    resultsSheet = ss.insertSheet('QuizResults');
    resultsSheet.appendRow(['ID', 'StudentName', 'Email', 'Role', 'SetId', 'SetTitle', 'Difficulty', 'Score', 'Total', 'Pct', 'SubmittedAt']);
    resultsSheet.setFrozenRows(1);
  }

  // Remove blank default Sheet1 once our tabs exist
  var def = ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1) {
    try { ss.deleteSheet(def); } catch (err) {}
  }

  return { ss: ss, usersSheet: usersSheet, resultsSheet: resultsSheet };
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function nowStamp_() {
  var tz = Session.getScriptTimeZone() || 'Asia/Kolkata';
  return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');
}

function rowsToObjects_(sheet) {
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row || row.join('') === '') continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[String(headers[j])] = row[j];
    }
    out.push(obj);
  }
  return out;
}

function doGet(e) {
  try {
    var db = getDB_();
    var users = rowsToObjects_(db.usersSheet);
    var results = rowsToObjects_(db.resultsSheet);
    return jsonOut_({
      ok: true,
      service: 'NLS CRM Google Drive Backend',
      sheetName: db.ss.getName(),
      sheetUrl: db.ss.getUrl(),
      usersCount: users.length,
      submissionsCount: results.length,
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var data = {};
    if (e && e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    }
    var action = String(data.action || 'ping');
    var db = getDB_();

    if (action === 'ping') {
      var usersP = rowsToObjects_(db.usersSheet);
      var resultsP = rowsToObjects_(db.resultsSheet);
      return jsonOut_({
        ok: true,
        sheetName: db.ss.getName(),
        sheetUrl: db.ss.getUrl(),
        usersCount: usersP.length,
        submissionsCount: resultsP.length,
      });
    }

    if (action === 'getSalt') {
      var emailS = String(data.email || '').trim().toLowerCase();
      if (!emailS) return jsonOut_({ ok: false, error: 'Email is required.' });
      var usersS = rowsToObjects_(db.usersSheet);
      for (var i = 0; i < usersS.length; i++) {
        if (String(usersS[i].Email || '').trim().toLowerCase() === emailS) {
          return jsonOut_({
            ok: true,
            salt: String(usersS[i].Salt || ''),
            accountType: String(usersS[i].Role || 'Student'),
          });
        }
      }
      return jsonOut_({ ok: false, notFound: true, error: 'No account found with this email. Please create an account first.' });
    }

    if (action === 'register') {
      var nameR = String(data.name || '').trim();
      var emailR = String(data.email || '').trim().toLowerCase();
      var roleR = data.accountType === 'Admin' ? 'Admin' : 'Student';
      var saltR = String(data.salt || '');
      var hashR = String(data.passwordHash || '');
      var invR = String(data.inviteCode || '').trim();

      if (roleR === 'Admin' && invR !== ADMIN_INVITE_CODE) {
        return jsonOut_({ ok: false, error: 'Invalid Admin invite code. Only authorized Admins can register.' });
      }
      if (!nameR || !emailR || !saltR || !hashR) {
        return jsonOut_({ ok: false, error: 'Missing required account fields.' });
      }

      var existingUsers = rowsToObjects_(db.usersSheet);
      for (var u = 0; u < existingUsers.length; u++) {
        if (String(existingUsers[u].Email || '').trim().toLowerCase() === emailR) {
          return jsonOut_({ ok: false, error: 'An account with this email already exists. Please sign in.' });
        }
      }

      var newId = existingUsers.length + 1;
      var createdAt = nowStamp_();
      db.usersSheet.appendRow([newId, nameR, emailR, roleR, saltR, hashR, createdAt]);
      return jsonOut_({
        ok: true,
        user: { id: newId, name: nameR, email: emailR, accountType: roleR, createdAt: createdAt },
      });
    }

    if (action === 'login') {
      var emailL = String(data.email || '').trim().toLowerCase();
      var roleL = data.accountType === 'Admin' ? 'Admin' : 'Student';
      var hashL = String(data.passwordHash || '');
      var invL = String(data.inviteCode || '').trim();

      if (roleL === 'Admin' && invL !== ADMIN_INVITE_CODE) {
        return jsonOut_({ ok: false, error: 'Invalid Admin invite code. Please enter the correct invite code.' });
      }

      var allUsers = rowsToObjects_(db.usersSheet);
      for (var k = 0; k < allUsers.length; k++) {
        var rowU = allUsers[k];
        if (String(rowU.Email || '').trim().toLowerCase() === emailL) {
          var storedRole = String(rowU.Role || 'Student');
          if (storedRole !== roleL) {
            return jsonOut_({ ok: false, error: 'This email is registered as ' + storedRole + '. Switch Account Type to ' + storedRole + ' above.' });
          }
          if (String(rowU.PasswordHash || '') !== hashL) {
            return jsonOut_({ ok: false, error: 'Incorrect password. Please try again.' });
          }
          return jsonOut_({
            ok: true,
            user: {
              id: Number(rowU.ID) || (k + 1),
              name: String(rowU.Name || ''),
              email: emailL,
              accountType: storedRole,
              createdAt: String(rowU.CreatedAt || ''),
            },
          });
        }
      }
      return jsonOut_({ ok: false, notFound: true, error: 'No account found with this email. Please create an account first.' });
    }

    if (action === 'submitQuiz') {
      var sub = data.submission || {};
      var resRows = rowsToObjects_(db.resultsSheet);
      var subId = String(sub.clientKey || ('sub-' + Date.now() + '-' + (resRows.length + 1)));

      // Prevent duplicate rows on retry
      for (var r = 0; r < resRows.length; r++) {
        if (String(resRows[r].ID || '') === subId) {
          return jsonOut_({ ok: true, duplicate: true, id: subId });
        }
      }

      var score = Number(sub.score) || 0;
      var total = Number(sub.total) || 10;
      var pct = Number(sub.pct != null ? sub.pct : (total ? Math.round((score / total) * 100) : 0));
      var submittedAt = String(sub.submittedAt || nowStamp_());

      db.resultsSheet.appendRow([
        subId,
        String(sub.userName || 'Student'),
        String(sub.userEmail || '—'),
        String(sub.accountType || 'Student'),
        String(sub.setId || ''),
        String(sub.setTitle || 'Quiz'),
        String(sub.difficulty || 'Easy'),
        score,
        total,
        pct,
        submittedAt,
      ]);

      return jsonOut_({ ok: true, id: subId, submittedAt: submittedAt });
    }

    if (action === 'getResults') {
      var invG = String(data.inviteCode || '').trim();
      if (invG !== ADMIN_INVITE_CODE) {
        return jsonOut_({ ok: false, error: 'Unauthorized: invalid Admin invite code.' });
      }
      var allRes = rowsToObjects_(db.resultsSheet);
      var submissions = allRes.map(function (row) {
        return {
          clientKey: String(row.ID || ''),
          id: String(row.ID || ''),
          userName: String(row.StudentName || 'Student'),
          userEmail: String(row.Email || '—'),
          accountType: String(row.Role || 'Student'),
          setId: String(row.SetId || ''),
          setTitle: String(row.SetTitle || 'Quiz'),
          difficulty: String(row.Difficulty || 'Easy'),
          score: Number(row.Score) || 0,
          total: Number(row.Total) || 10,
          pct: Number(row.Pct) || 0,
          submittedAt: String(row.SubmittedAt || ''),
          cloudSynced: true,
        };
      }).reverse();

      var usersCount = rowsToObjects_(db.usersSheet).length;
      return jsonOut_({
        ok: true,
        submissions: submissions,
        usersCount: usersCount,
        sheetUrl: db.ss.getUrl(),
      });
    }

    return jsonOut_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (err) {}
  }
}
