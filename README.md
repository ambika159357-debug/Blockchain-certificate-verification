# Blockchain-Based Academic Certificate Verification System — Frontend

A modern, responsive HTML5, CSS3, and ES6+ JavaScript frontend for issuing, managing, downloading, sharing, and verifying academic certificates using SHA-256 hashing and blockchain records.

## Folder Structure

```text
frontend/
├── index.html
├── login.html
├── admin-login.html
├── student-login.html
├── verifier-login.html
├── admin/
│   ├── dashboard.html
│   ├── add-student.html
│   ├── students.html
│   ├── generate-certificate.html
│   ├── certificate-records.html
│   ├── revoke-certificate.html
│   └── verification-history.html
├── student/
│   ├── dashboard.html
│   ├── profile.html
│   ├── my-certificates.html
│   └── certificate-details.html
├── verifier/
│   ├── dashboard.html
│   ├── verify-certificate.html
│   └── verification-history.html
├── assets/
│   ├── images/
│   ├── icons/
│   └── logo/
├── css/
│   ├── style.css
│   ├── dashboard.css
│   ├── auth.css
│   ├── certificate.css
│   └── responsive.css
├── js/
│   ├── config.js
│   ├── api.js
│   ├── auth.js
│   ├── admin.js
│   ├── student.js
│   ├── verifier.js
│   ├── certificate.js
│   └── validation.js
└── README.md
```

## Backend Configuration

The API base URL is configured in `js/config.js` and defaults to:

```text
http://localhost:5000/api
```

You can also override it at runtime in browser DevTools via:

```js
localStorage.setItem('bcvs_api_base_url', 'http://localhost:5000/api');
```

## Expected REST API Endpoints

- **Authentication:** `POST /auth/admin/login`, `POST /auth/student/login`, `POST /auth/verifier/login`, `POST /auth/logout`
- **Admin:** `GET /admin/stats`, `GET/POST /admin/students`, `POST /admin/certificates/generate`, `POST /admin/certificates/register`, `GET /admin/certificates`, `POST /admin/certificates/revoke`, `GET /admin/verification-history`
- **Student:** `GET /student/dashboard`, `GET /student/profile`, `GET /student/certificates`, `GET /certificates/:id`, `GET /certificates/:id/download`
- **Verifier:** `GET /verifier/dashboard`, `POST /verify/upload` (multipart `certificate`), `GET /verify/:id`, `GET /verifier/history`

## Running Locally

Serve the `frontend` directory with any static HTTP server, for example:

```bash
npx serve .
```

or

```bash
python -m http.server 3000
```
