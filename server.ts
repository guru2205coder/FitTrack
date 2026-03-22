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
const firebaseConfig = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));

admin.initializeApp({
  projectId: firebaseConfig.projectId,
});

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

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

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

      // Mock email sending
      console.log(`Sending email to ${email} with password: ${password}`);
      
      res.json({ 
        success: true, 
        uid: userRecord.uid, 
        password // Returning password for demo/mock purposes as requested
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
