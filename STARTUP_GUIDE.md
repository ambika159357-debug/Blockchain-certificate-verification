# Standalone Startup Guide (Without Antigravity)

This guide explains how to run the **Blockchain-Based Academic Certificate Verification System** directly from **Windows Command Prompt (CMD)** after closing Antigravity completely.

---

## 1. Applications & Services Required

Open/run these in the following order:
1. **MongoDB (`mongod.exe`)** — Database on `127.0.0.1:27017`
2. **Ganache** *(required for on-chain registration, verification, and revocation)* — Local Ethereum RPC on `http://127.0.0.1:7545`
3. **Node.js Backend (`server.js`)** — REST API on `http://localhost:5000`
4. **Static Frontend Server (`python -m http.server`)** — Web UI on `http://127.0.0.1:8080`
5. **Web Browser** — Chrome / Edge

---

## 2. Environment Configuration Check (`backend\.env`)

Verify `C:\Users\deepi\OneDrive\Desktop\frontend\backend\.env` contains:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/certificate_verification
JWT_SECRET=dev_change_this_jwt_secret_key
BLOCKCHAIN_RPC_URL=http://127.0.0.1:7545
CONTRACT_ADDRESS=<paste_deployed_contract_address_from_Remix_or_Ganache>
ISSUER_PRIVATE_KEY=<paste_account_0_private_key_from_Ganache>
```

> **Note:** `CONTRACT_ADDRESS` and `ISSUER_PRIVATE_KEY` are blank until you deploy `backend\contracts\CertificateVerification.sol` to Ganache using Remix IDE. Sign Up, Login, Student Management, and PDF Generation work with MongoDB alone; Blockchain Registration, Verification, and Revocation require Ganache + these two `.env` values.

---

## 3. Exact Startup Order in Windows CMD

### Step 1: Start MongoDB (CMD Window 1)
If MongoDB is not already running as a Windows Service, open **CMD** and run:
```cmd
mkdir C:\data\db
"C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe" --dbpath C:\data\db --bind_ip 127.0.0.1 --port 27017
```
*(If your MongoDB version folder is `7.0` or `6.0`, adjust `8.0` accordingly, or run `where mongod` if it is in PATH.)*

### Step 2: Start Ganache (GUI or CLI)
Open **Ganache** and click **Quickstart** (ensure RPC Server is `http://127.0.0.1:7545`).

### Step 3: Start the Backend Server (CMD Window 2)
Open a **second CMD window** in the `backend` folder:
```cmd
cd C:\Users\deepi\OneDrive\Desktop\frontend\backend
npm start
```
You should see:
```text
MongoDB connected: 127.0.0.1
Server running on http://localhost:5000
```

### Step 4: Start the Frontend Server (CMD Window 3)
Open a **third CMD window** in the `frontend` root folder:
```cmd
cd C:\Users\deepi\OneDrive\Desktop\frontend
python -m http.server 8080 --bind 127.0.0.1
```

### Step 5: Open the Website in Your Browser
Visit:
- **Homepage:** `http://127.0.0.1:8080/index.html`
- **Sign Up Page:** `http://127.0.0.1:8080/signup.html`
- **Login Portal:** `http://127.0.0.1:8080/login.html`

---

## 4. How to Check Whether MongoDB Is Connected

Open `http://localhost:5000/api/health` in your browser or run in CMD:
```cmd
curl http://localhost:5000/api/health
```
Expected output:
```json
{"status":"ok","service":"Blockchain Certificate Verification API","database":"connected"}
```

---

## 5. How to Test Sign Up & Verify Details Are Saved in MongoDB

1. Open `http://127.0.0.1:8080/signup.html` and register a **Verifier / Employer** (e.g., `Priya Nair`, `Acme Tech`, `priya@acme.com`, password `Password123`).
   *(For **Student** sign up, the USN and email must first exist in the `students` collection—added by Admin on `admin/add-student.html`.)*
2. Complete the **Email Verification** step shown on screen (click **Verify Email & Activate Account**). Status changes from **Email Verification Pending** to **Registered**.
3. Check the saved MongoDB document directly from CMD:
   ```cmd
   cd C:\Users\deepi\OneDrive\Desktop\frontend\backend
   node -e "require('dotenv').config(); const mongoose=require('mongoose'); const User=require('./models/User'); (async()=>{ await mongoose.connect(process.env.MONGODB_URI); console.log(await User.find({},{name:1,email:1,role:1,emailVerified:1,accountStatus:1,studentId:1,organizationName:1})); process.exit(0); })();"
   ```
   You will see your newly registered user stored in MongoDB with `emailVerified: true` and `accountStatus: 'active'`.

---

## 6. How to Stop the Application Safely

1. In **CMD Window 3 (Frontend)**: press `Ctrl + C`.
2. In **CMD Window 2 (Backend)**: press `Ctrl + C`.
3. In **CMD Window 1 (MongoDB)**: press `Ctrl + C` once (wait for clean shutdown) before closing the window.
4. Close **Ganache** normally.
