window.NLS_SEED_DATA = {
  "meta": {
    "appName": "NLS CRM",
    "version": "5.0.0-final",
    "currency": "INR",
    "currencySymbol": "₹",
    "lastUpdated": "2026-12-22T09:20:00.000Z"
  },
  "settings": {
    "simpleHints": true,
    "priorities": [
      "A+",
      "A",
      "B",
      "C",
      "D"
    ],
    "orgTypes": [
      "Customer",
      "Prospect",
      "Supplier",
      "Partner",
      "Other"
    ],
    "stages": [
      "Lead",
      "Qualified",
      "Demo",
      "Proposal",
      "Closed"
    ],
    "oppStatuses": [
      "Open",
      "Closed",
      "Lost",
      "Abandoned",
      "On Hold"
    ],
    "leadStatuses": [
      "New",
      "Contacted",
      "Interested",
      "Not Interested",
      "Converted"
    ],
    "sources": [
      "Website",
      "Social Media",
      "Phone Outreach",
      "Email Campaign",
      "Networking",
      "Walk-in",
      "Referral"
    ],
    "lossReasons": [
      "Price",
      "Functionality",
      "Competitor",
      "Complaint",
      "Timing",
      "Other"
    ],
    "interactionTypes": [
      "Call",
      "Email",
      "In Person",
      "WhatsApp / SMS",
      "LinkedIn",
      "Direct Mail"
    ],
    "ticketCategories": [
      "Login / Access",
      "Connectivity",
      "Billing / Payment",
      "Technical Bug",
      "Order / Service",
      "How-To Question",
      "Security Incident"
    ],
    "ticketSubcategories": {
      "Login / Access": [
        "Password Reset",
        "Account Locked",
        "MFA / Verification",
        "Permission Denied"
      ],
      "Connectivity": [
        "No Internet",
        "VPN / Proxy Error",
        "Timeout / Server Down",
        "DNS Issue"
      ],
      "Billing / Payment": [
        "Duplicate Tax / GST",
        "Invoice Copy",
        "Payment Failed",
        "Refund Request"
      ],
      "Technical Bug": [
        "Printer / Hardware",
        "App Crash",
        "Slow Performance",
        "Display Glitch"
      ],
      "Order / Service": [
        "Order Status Mismatch",
        "Delivery Delay",
        "Missing Item",
        "Renewal Inquiry"
      ],
      "How-To Question": [
        "Export CSV",
        "Report Setup",
        "User Onboarding",
        "Navigation Help"
      ],
      "Security Incident": [
        "Phishing / Suspicious Email",
        "Unauthorized Access",
        "MFA Bypass Request",
        "Data Exposure Risk"
      ]
    },
    "ticketPriorities": [
      "Low",
      "Medium",
      "High",
      "Urgent"
    ],
    "ticketStatuses": [
      "Open",
      "In Progress",
      "Waiting on Customer",
      "Escalated to L2",
      "Escalated to Security",
      "Resolved",
      "Closed"
    ],
    "states": [
      "Andhra Pradesh",
      "Assam",
      "Bihar",
      "Chhattisgarh",
      "Delhi",
      "Goa",
      "Gujarat",
      "Haryana",
      "Himachal Pradesh",
      "Jharkhand",
      "Karnataka",
      "Kerala",
      "Madhya Pradesh",
      "Maharashtra",
      "Odisha",
      "Punjab",
      "Rajasthan",
      "Tamil Nadu",
      "Telangana",
      "Uttar Pradesh",
      "Uttarakhand",
      "West Bengal",
      "Other"
    ]
  },
  "users": [
    {
      "id": 1,
      "name": "Admin",
      "active": true,
      "email": "admin@nlscrm.local",
      "role": "Admin",
      "passwordHash": "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9"
    }
  ],
  "organizations": [],
  "contacts": [],
  "leads": [],
  "opportunities": [],
  "interactions": [],
  "tickets": [],
  "tasks": [],
  "knowledgeBase": [
    {
      "id": "KB-101",
      "title": "Account Lockout & Safe Password Reset",
      "category": "Login / Access",
      "version": "v2.1",
      "effectiveDate": "2026-12-22",
      "applicability": "All portal users (L1 Support)",
      "status": "Approved",
      "owner": "Admin",
      "steps": "1. Verify caller identity using registered email or account ID.\n2. Check System Status page for login issues.\n3. Never ask for or record the user's password.\n4. Trigger the official self-service password reset link.\n5. If locked for repeated security failures, pass to L2 / Security rather than bypassing the lock.",
      "flaggedNote": ""
    },
    {
      "id": "KB-102",
      "title": "Exporting Records to Excel CSV",
      "category": "How-To Question",
      "version": "v1.2",
      "effectiveDate": "2026-12-22",
      "applicability": "Admin & Sales users",
      "status": "Approved",
      "owner": "Admin",
      "steps": "1. Open the target page (for example, People or Companies).\n2. Apply any needed search filters first.\n3. Click Export CSV in the top right.\n4. Keep exported customer data private and safe.",
      "flaggedNote": ""
    },
    {
      "id": "KB-103",
      "title": "GST / Tax Invoice Discrepancy Triage",
      "category": "Billing / Payment",
      "version": "v1.4",
      "effectiveDate": "2026-12-22",
      "applicability": "L1 & Billing Support",
      "status": "Approved",
      "owner": "Admin",
      "steps": "1. Confirm exact invoice number and observed time (do NOT store card numbers).\n2. Clear browser cache and re-generate PDF once.\n3. Test on a second computer if available.\n4. If error repeats, pass to L2 using the full Hand-off Form.",
      "flaggedNote": ""
    },
    {
      "id": "KB-104",
      "title": "Receipt Printer Disconnect Troubleshooting",
      "category": "Technical Bug",
      "version": "v1.0",
      "effectiveDate": "2026-12-22",
      "applicability": "Retail counter devices",
      "status": "Approved",
      "owner": "Admin",
      "steps": "1. Confirm whether the issue affects 1 counter or all counters.\n2. Check USB cable connection and turn off USB power saving.\n3. Verify print service is running.\n4. Pass to L2 if disconnects keep happening.",
      "flaggedNote": ""
    },
    {
      "id": "KB-105",
      "title": "Order Status Mismatch Verification",
      "category": "Order / Service",
      "version": "v1.1",
      "effectiveDate": "2026-12-22",
      "applicability": "L1 Order Support",
      "status": "Approved",
      "owner": "Admin",
      "steps": "1. Confirm order ID and verify the right customer account.\n2. Check System Status page for Order Sync delay.\n3. Compare portal time with dispatch time.\n4. If gap exceeds 2 hours, pass to L2 with both times.",
      "flaggedNote": ""
    },
    {
      "id": "KB-106",
      "title": "MFA Bypass & Security Verification Policy",
      "category": "Security Incident",
      "version": "v3.0",
      "effectiveDate": "2026-12-22",
      "applicability": "Mandatory for all agents",
      "status": "Approved",
      "owner": "Admin",
      "steps": "1. Agents must NEVER turn off MFA or skip identity checks to save time.\n2. Explain the safety rule politely and clearly.\n3. Send real device-loss requests through the approved security check queue.\n4. Log the request under Security Incident > MFA Bypass Request.",
      "flaggedNote": ""
    }
  ],
  "serviceStatus": [
    {
      "id": "svc-login",
      "name": "Customer Portal & Login",
      "status": "Operational",
      "updatedAt": "2026-12-22",
      "note": "Working normally."
    },
    {
      "id": "svc-billing",
      "name": "Billing & GST PDF Engine",
      "status": "Operational",
      "updatedAt": "2026-12-22",
      "note": "Working normally."
    },
    {
      "id": "svc-orders",
      "name": "Order Sync API",
      "status": "Operational",
      "updatedAt": "2026-12-22",
      "note": "Working normally."
    },
    {
      "id": "svc-notify",
      "name": "Email & SMS Alerts",
      "status": "Operational",
      "updatedAt": "2026-12-22",
      "note": "Working normally."
    },
    {
      "id": "svc-network",
      "name": "VPN & Branch Connectivity",
      "status": "Operational",
      "updatedAt": "2026-12-22",
      "note": "Working normally."
    }
  ],
  "activityFeed": [],
  "practice": {
    "quizScore": null,
    "quizAnswers": {},
    "qualityChecklist": {},
    "tasks": {
      "createdLead": false,
      "convertedLead": false,
      "loggedInteraction": false,
      "movedPipeline": false,
      "usedDecisionTree": false,
      "wroteEscalation": false,
      "checkedKB": false
    }
  },
  "authUsers": []
};
