/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import admin from "firebase-admin";
import fs from "fs";
import nodemailer from "nodemailer";

// Load firebase config for project ID
let firebaseConfig: any = {};
try {
  if (fs.existsSync("./firebase-applet-config.json")) {
    firebaseConfig = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
  }
} catch (e) {
  console.warn("Could not load firebase-applet-config.json, falling back to environment variables.");
}

const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

if (serviceAccountKey) {
  // Use Service Account Key if provided (Required for Vercel)
  const serviceAccount = JSON.parse(serviceAccountKey);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: firebaseConfig.projectId || process.env.FIREBASE_PROJECT_ID,
  });
} else {
  // Fallback to default credentials (Works in AI Studio / Google Cloud)
  admin.initializeApp({
    projectId: firebaseConfig.projectId || process.env.FIREBASE_PROJECT_ID,
  });
}

const auth = admin.auth();
const db = admin.firestore();

// Initialize Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

const app = express();
app.use(express.json());

// API routes go here
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Admin: Send Invite Email
app.post("/api/admin/send-invite-email", async (req, res) => {
  const { email, name, inviteLink } = req.body;

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.warn("Gmail credentials not configured. Skipping email send.");
    return res.status(503).json({ 
      error: "Email service not configured. Please set GMAIL_USER and GMAIL_APP_PASSWORD in the Secrets panel." 
    });
  }

  try {
    const mailOptions = {
      from: `"FitTrack" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Welcome to FitTrack!',
      text: `Hi ${name},\n\nYou've been invited to join FitTrack. Please complete your registration using the link below:\n\n${inviteLink}\n\nSee you there!`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
          <h2 style="color: #059669;">Welcome to FitTrack!</h2>
          <p>Hi ${name},</p>
          <p>You've been invited to join our fitness community. Please click the button below to complete your registration and set your password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${inviteLink}" style="background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Complete Registration</a>
          </div>
          <p style="color: #6b7280; font-size: 14px;">If the button doesn't work, you can also copy and paste this link into your browser:</p>
          <p style="color: #6b7280; font-size: 14px; word-break: break-all;">${inviteLink}</p>
          <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
          <p style="color: #9ca3af; font-size: 12px;">This is an automated message from FitTrack.</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Invite email sent to ${email} via Gmail`);
    res.json({ success: true });
  } catch (error: any) {
    console.error("Error sending email via Gmail:", error);
    res.status(500).json({ error: "Failed to send email. Check your Gmail App Password configuration." });
  }
});

// Admin: Create User
app.post("/api/admin/create-user", async (req, res) => {
  const { email, name, role, adminEmail } = req.body;

  // Verify requester is admin (basic check for now, should be more robust)
  if (adminEmail !== "gururajkaki378@gmail.com") {
    const adminUser = await db.collection("users").where("email", "==", adminEmail).get();
    if (adminUser.empty || adminUser.docs[0].data().role !== "admin") {
      return res.status(403).json({ error: "Unauthorized" });
    }
  }

  try {
    const password = Math.random().toString(36).slice(-8);
    const userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
    });

    // Create user profile in Firestore
    await db.collection("users").doc(userRecord.uid).set({
      uid: userRecord.uid,
      name,
      email,
      role: role || "user",
      createdAt: new Date().toISOString(),
      needsPasswordChange: true,
      membershipStatus: "none",
      assignedPlans: []
    });

    // Send real email with password
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      try {
        const mailOptions = {
          from: `"FitTrack" <${process.env.GMAIL_USER}>`,
          to: email,
          subject: 'Welcome to FitTrack - Your Account Credentials',
          text: `Hi ${name},\n\nAn account has been created for you on FitTrack.\n\nYour login credentials are:\nEmail: ${email}\nPassword: ${password}\n\nPlease log in and change your password as soon as possible.\n\nLogin here: ${process.env.APP_URL || 'https://ais-dev-ltlws5tn4g4n4efcbmwjgk-608461033411.asia-east1.run.app'}/login`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
              <h2 style="color: #059669;">Welcome to FitTrack!</h2>
              <p>Hi ${name},</p>
              <p>An account has been created for you. You can now log in using the following credentials:</p>
              <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p style="margin: 5px 0;"><strong>Email:</strong> ${email}</p>
                <p style="margin: 5px 0;"><strong>Password:</strong> ${password}</p>
              </div>
              <p>Please log in and change your password as soon as possible for security.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${process.env.APP_URL || 'https://ais-dev-ltlws5tn4g4n4efcbmwjgk-608461033411.asia-east1.run.app'}/login" style="background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Log In Now</a>
              </div>
              <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
              <p style="color: #9ca3af; font-size: 12px;">This is an automated message from FitTrack.</p>
            </div>
          `,
        };
        await transporter.sendMail(mailOptions);
        console.log(`Credentials email sent to ${email}`);
      } catch (emailError) {
        console.error("Error sending credentials email:", emailError);
        // We don't fail the whole request if email fails, but we log it
      }
    } else {
      console.warn("Gmail credentials not configured. Skipping credentials email.");
    }
    
    res.json({ 
      success: true, 
      uid: userRecord.uid, 
      password // Still returning password in response just in case
    });
  } catch (error: any) {
    console.error("Error creating user:", error);
    if (error.message.includes('identitytoolkit.googleapis.com')) {
      res.status(403).json({ error: "Identity Toolkit API is disabled. Please enable it in your Google Cloud Console to create users." });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Admin: Delete User
app.post("/api/admin/delete-user", async (req, res) => {
  const { uid, adminEmail } = req.body;

  try {
    if (!uid) {
      return res.status(400).json({ error: "User ID is required." });
    }

    if (!adminEmail) {
      return res.status(400).json({ error: "Admin email is required." });
    }

    // Prevent deleting the main admin
    const targetUser = await db.collection("users").doc(uid).get();
    
    if (!targetUser.exists) {
      return res.status(404).json({ error: "User not found in Firestore." });
    }

    if (targetUser.data()?.email === "gururajkaki378@gmail.com") {
      return res.status(403).json({ error: "Cannot delete the main administrator." });
    }

    // Verify requester is admin
    if (adminEmail !== "gururajkaki378@gmail.com") {
      const adminUser = await db.collection("users").where("email", "==", adminEmail).get();
      if (adminUser.empty || adminUser.docs[0].data().role !== "admin") {
        return res.status(403).json({ error: "Unauthorized" });
      }
    }

    // Soft delete: Mark as deleted and clear sensitive info in Firestore
    // We can't use auth.deleteUser due to Identity Toolkit API being disabled in managed projects
    await db.collection("users").doc(uid).update({
      isDeleted: true,
      deletedAt: new Date().toISOString(),
      email: `deleted_${uid}@example.com`, // Scramble email to allow reuse if needed (though Auth still has it)
      name: "Deleted User",
      phone: null,
      assignedPlans: [],
      membershipStatus: 'none'
    });

    res.json({ success: true, message: "User has been deactivated and marked as deleted." });
  } catch (error: any) {
    console.error("Error deactivating user:", error);
    // Ensure we always return JSON even on unexpected errors
    res.status(500).json({ 
      error: error.message || "An unexpected error occurred during user deletion.",
      code: error.code // Include error code if available (e.g., Firestore error codes)
    });
  }
});

// Vite middleware for development
if (process.env.NODE_ENV !== "production") {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Only listen if not running as a Vercel Serverless Function
if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export default app;
