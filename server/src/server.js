import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import initSqlJs from "sql.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = Number(process.env.PORT || 5000);
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const JWT_SECRET = process.env.JWT_SECRET || "development-only-secret";
const TRUSTED_ORIGINS = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean);

const databasePath = process.env.DATABASE_PATH || "./school.db";
const resolvedDatabasePath = path.resolve(databasePath);

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(cors({
  origin(origin, callback) {
    if (!origin || TRUSTED_ORIGINS.includes(origin)) return callback(null, true);
    return callback(new Error("CORS origin is not allowed."));
  },
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

const requestLog = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 120;

function apiRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || "unknown";
  const current = requestLog.get(key);

  if (!current || now - current.startedAt > RATE_WINDOW_MS) {
    requestLog.set(key, { startedAt: now, count: 1 });
    return next();
  }

  current.count += 1;
  if (current.count > RATE_LIMIT) {
    return res.status(429).json({
      success: false,
      message: "Too many requests. Please try again later."
    });
  }

  next();
}

app.use("/api", apiRateLimit);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SQL = await initSqlJs({
  locateFile: (file) =>
    path.join(__dirname, "..", "node_modules", "sql.js", "dist", file)
});

let db;
if (fs.existsSync(resolvedDatabasePath)) {
  db = new SQL.Database(fs.readFileSync(resolvedDatabasePath));
} else {
  db = new SQL.Database();
}

function persistDatabase() {
  const binary = db.export();
  fs.mkdirSync(path.dirname(resolvedDatabasePath), { recursive: true });
  fs.writeFileSync(resolvedDatabasePath, Buffer.from(binary));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function run(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.run(params);
  const changes = db.getRowsModified();
  stmt.free();
  persistDatabase();
  return { changes };
}

function insert(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
  const row = queryOne("SELECT last_insert_rowid() AS id");
  persistDatabase();
  return { lastInsertRowid: row?.id ?? null };
}

function count(table, where = "") {
  const row = queryOne(
    `SELECT COUNT(*) AS count FROM ${table}${where ? ` WHERE ${where}` : ""}`
  );
  return Number(row?.count || 0);
}

db.run("PRAGMA foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS school_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  school_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leaders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  name TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS programmes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS achievers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  institution TEXT NOT NULL,
  achievement TEXT NOT NULL DEFAULT 'NEET Qualified',
  photo_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS news_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  event_date TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS gallery (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  image_url TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  class_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

function seed() {
  if (!count("admins")) {
    insert(
      `INSERT INTO admins (name,email,password_hash,role) VALUES (?,?,?,?)`,
      [
        "School Administrator",
        "admin@sunshinepublic.edu.in",
        bcrypt.hashSync("Admin@12345", 12),
        "admin"
      ]
    );
  }

  if (!count("school_settings")) {
    insert(
      `INSERT INTO school_settings (id,school_name,email,phone,address) VALUES (1,?,?,?,?)`,
      [
        "Sunshine Public School",
        "info@sunshinepublic.edu.in",
        "+91 98765 43210",
        "New Delhi, India"
      ]
    );
  }

  if (!count("leaders")) {
    const rows = [
      ["PRINCIPAL","Dr. Rakesh Sharma","We believe every child can learn, grow and lead.","https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=500&q=90",1],
      ["CHAIRMAN","Mr. Arun Mehta","Education builds the foundation of a responsible society.","https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=500&q=90",2],
      ["EXECUTIVE CHAIRMAN","Mr. Rajiv Sharma","Our mission is to combine knowledge, values and confidence.","https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=90",3]
    ];
    for (const row of rows) {
      insert(`INSERT INTO leaders (role,name,message,photo_url,sort_order) VALUES (?,?,?,?,?)`, row);
    }
  }

  if (!count("programmes")) {
    const rows = [
      ["Adarsha Super Special Group","Classes VI to XII","Focused academic groups with mentoring and continuous assessment.","📚",1],
      ["Digital Laboratory & Classroom","Smart Learning","Technology-enabled classrooms for interactive learning.","💻",2],
      ["Computer Education","Digital Skills","Practical computer education for a technology-driven future.","🖥️",3],
      ["Art Education","Creative Development","Creative activities that encourage imagination and expression.","🎨",4],
      ["Morning Assembly & NCC","Discipline & Leadership","Activities that develop discipline, teamwork and leadership.","🏅",5],
      ["Science & Practical Learning","Hands-on Education","Experiments and projects that connect classroom concepts with real life.","🔬",6]
    ];
    for (const row of rows) {
      insert(`INSERT INTO programmes (title,subtitle,description,icon,sort_order) VALUES (?,?,?,?,?)`, row);
    }
  }

  if (!count("achievers")) {
    const rows = [
      ["Imran Hussain","F.A.A Medical College","NEET Qualified","https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=400&q=90"],
      ["Abdus Samim Mondal","Jorhat Medical College","NEET Qualified","https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=90"],
      ["Ramjan Ali","GM College, Sri Nagar","NEET Qualified","https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=90"]
    ];
    for (const row of rows) {
      insert(`INSERT INTO achievers (name,institution,achievement,photo_url) VALUES (?,?,?,?)`, row);
    }
  }

  if (!count("news_events")) {
    const rows = [
      ["CAMPUS EVENT","Annual Function & Cultural Celebration","A memorable evening of music, dance, drama and student performances.","https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=90","2025-02-18"],
      ["SPECIAL GUEST","Zubeen Garg Visits Sunshine Public School","An inspiring campus moment with music, interaction and encouragement.","https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=900&q=90","2025-02-02"],
      ["ACHIEVEMENT","Award Winning Ceremony","Celebrating academic excellence, leadership and contribution.","https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=900&q=90","2025-01-20"],
      ["SPORTS","Annual Sports Day","Teamwork, healthy competition and unforgettable sporting moments.","https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=900&q=90","2025-01-12"]
    ];
    for (const row of rows) {
      insert(`INSERT INTO news_events (category,title,description,image_url,event_date) VALUES (?,?,?,?,?)`, row);
    }
  }

  if (!count("gallery")) {
    const rows = [
      ["Annual Function","https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=800&q=90"],
      ["Sports Day","https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=90"],
      ["Science Exhibition","https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=90"],
      ["School Campus","https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=800&q=90"]
    ];
    for (const row of rows) {
      insert(`INSERT INTO gallery (title,image_url) VALUES (?,?)`, row);
    }
  }
}

seed();
persistDatabase();

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";

  if (!token) {
    return res.status(401).json({ success:false, message:"Authentication required." });
  }

  try {
    req.admin = jwt.verify(token, JWT_SECRET, {
      issuer: "sunshine-school",
      audience: "sunshine-school-admin"
    });
    next();
  } catch {
    return res.status(401).json({ success:false, message:"Invalid or expired token." });
  }
}

function requireFields(body, fields) {
  return fields.every((field) => String(body?.[field] ?? "").trim());
}

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    service: "sunshine-school-api",
    status: "healthy",
    database: "connected",
    part: 5
  });
});

app.get("/api", (_req, res) => {
  res.json({
    name: "Sunshine Public School API",
    version: "1.0.2",
    status: "online"
  });
});

app.post("/api/auth/login", (req, res) => {
  const { email = "", password = "" } = req.body ?? {};
  const admin = queryOne("SELECT * FROM admins WHERE email = ?", [email.trim().toLowerCase()]);

  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return res.status(401).json({ success:false, message:"Invalid email or password." });
  }

  const token = jwt.sign(
    { id: admin.id, email: admin.email, role: admin.role, name: admin.name },
    JWT_SECRET,
    { expiresIn:"8h", issuer:"sunshine-school", audience:"sunshine-school-admin" }
  );

  res.json({
    success:true,
    data:{
      token,
      admin:{ id:admin.id, name:admin.name, email:admin.email, role:admin.role }
    }
  });
});

app.get("/api/auth/me", requireAdmin, (req, res) => {
  const admin = queryOne(
    "SELECT id,name,email,role,created_at FROM admins WHERE id = ?",
    [req.admin.id]
  );
  if (!admin) return res.status(401).json({success:false,message:"Admin account not found."});
  res.json({success:true,data:admin});
});

app.get("/api/school", (_req,res) =>
  res.json({success:true,data:queryOne("SELECT * FROM school_settings WHERE id=1")})
);

app.get("/api/leaders", (_req,res) =>
  res.json({success:true,data:queryAll("SELECT * FROM leaders ORDER BY sort_order,id")})
);

app.get("/api/programmes", (_req,res) =>
  res.json({success:true,data:queryAll("SELECT * FROM programmes ORDER BY sort_order,id")})
);

app.get("/api/achievers", (_req,res) =>
  res.json({success:true,data:queryAll("SELECT * FROM achievers ORDER BY id")})
);

app.get("/api/news-events", (_req,res) =>
  res.json({success:true,data:queryAll("SELECT * FROM news_events ORDER BY COALESCE(event_date,created_at) DESC,id DESC")})
);

app.get("/api/gallery", (_req,res) =>
  res.json({success:true,data:queryAll("SELECT * FROM gallery ORDER BY id DESC")})
);

app.post("/api/enquiries", (req,res) => {
  const {full_name,phone,email,class_name="",message=""} = req.body ?? {};

  if (!requireFields(req.body, ["full_name","phone","email"])) {
    return res.status(400).json({
      success:false,
      message:"Full name, phone and email are required."
    });
  }

  const result = insert(
    `INSERT INTO enquiries (full_name,phone,email,class_name,message) VALUES (?,?,?,?,?)`,
    [
      full_name.trim(),
      phone.trim(),
      email.trim().toLowerCase(),
      String(class_name).trim(),
      String(message).trim()
    ]
  );

  res.status(201).json({
    success:true,
    message:"Enquiry submitted successfully.",
    id:result.lastInsertRowid
  });
});

app.get("/api/enquiries", requireAdmin, (_req,res) =>
  res.json({
    success:true,
    data:queryAll("SELECT * FROM enquiries ORDER BY created_at DESC,id DESC")
  })
);

app.get("/api/admin/stats", requireAdmin, (_req,res) => {
  res.json({
    success:true,
    data:{
      leaders:count("leaders"),
      programmes:count("programmes"),
      achievers:count("achievers"),
      news:count("news_events"),
      gallery:count("gallery"),
      enquiries:count("enquiries"),
      new_enquiries:count("enquiries","status='new'")
    }
  });
});

app.get("/api/admin/enquiries", requireAdmin, (_req,res) =>
  res.json({
    success:true,
    data:queryAll("SELECT * FROM enquiries ORDER BY created_at DESC,id DESC")
  })
);

app.patch("/api/admin/enquiries/:id", requireAdmin, (req,res) => {
  const {status} = req.body ?? {};
  if (!["new","contacted","resolved"].includes(status)) {
    return res.status(400).json({success:false,message:"Invalid enquiry status."});
  }

  const result = run(
    "UPDATE enquiries SET status=? WHERE id=?",
    [status, req.params.id]
  );

  if (!result.changes) {
    return res.status(404).json({success:false,message:"Enquiry not found."});
  }

  res.json({success:true});
});

app.post("/api/admin/leaders", requireAdmin, (req,res) => {
  const {role,name,message="",photo_url="",sort_order=0} = req.body ?? {};
  if (!requireFields(req.body,["role","name"])) {
    return res.status(400).json({success:false,message:"Role and name are required."});
  }

  const result = insert(
    "INSERT INTO leaders (role,name,message,photo_url,sort_order) VALUES (?,?,?,?,?)",
    [role.trim(),name.trim(),message.trim(),photo_url.trim(),Number(sort_order)||0]
  );
  res.status(201).json({success:true,id:result.lastInsertRowid});
});

app.delete("/api/admin/leaders/:id", requireAdmin, (req,res) => {
  const result = run("DELETE FROM leaders WHERE id=?", [req.params.id]);
  if (!result.changes) return res.status(404).json({success:false,message:"Leader not found."});
  res.json({success:true});
});

app.post("/api/admin/programmes", requireAdmin, (req,res) => {
  const {title,subtitle="",description="",icon="",sort_order=0} = req.body ?? {};
  if (!requireFields(req.body,["title"])) {
    return res.status(400).json({success:false,message:"Title is required."});
  }

  const result = insert(
    "INSERT INTO programmes (title,subtitle,description,icon,sort_order) VALUES (?,?,?,?,?)",
    [title.trim(),subtitle.trim(),description.trim(),icon.trim(),Number(sort_order)||0]
  );
  res.status(201).json({success:true,id:result.lastInsertRowid});
});

app.delete("/api/admin/programmes/:id", requireAdmin, (req,res) => {
  const result = run("DELETE FROM programmes WHERE id=?", [req.params.id]);
  if (!result.changes) return res.status(404).json({success:false,message:"Programme not found."});
  res.json({success:true});
});

app.post("/api/admin/achievers", requireAdmin, (req,res) => {
  const {name,institution,achievement="NEET Qualified",photo_url=""} = req.body ?? {};
  if (!requireFields(req.body,["name","institution"])) {
    return res.status(400).json({success:false,message:"Name and institution are required."});
  }

  const result = insert(
    "INSERT INTO achievers (name,institution,achievement,photo_url) VALUES (?,?,?,?)",
    [name.trim(),institution.trim(),achievement.trim(),photo_url.trim()]
  );
  res.status(201).json({success:true,id:result.lastInsertRowid});
});

app.delete("/api/admin/achievers/:id", requireAdmin, (req,res) => {
  const result = run("DELETE FROM achievers WHERE id=?", [req.params.id]);
  if (!result.changes) return res.status(404).json({success:false,message:"Achiever not found."});
  res.json({success:true});
});

app.post("/api/admin/news-events", requireAdmin, (req,res) => {
  const {category,title,description="",image_url="",event_date=null} = req.body ?? {};
  if (!requireFields(req.body,["category","title"])) {
    return res.status(400).json({success:false,message:"Category and title are required."});
  }

  const result = insert(
    "INSERT INTO news_events (category,title,description,image_url,event_date) VALUES (?,?,?,?,?)",
    [category.trim(),title.trim(),description.trim(),image_url.trim(),event_date || null]
  );
  res.status(201).json({success:true,id:result.lastInsertRowid});
});

app.delete("/api/admin/news-events/:id", requireAdmin, (req,res) => {
  const result = run("DELETE FROM news_events WHERE id=?", [req.params.id]);
  if (!result.changes) return res.status(404).json({success:false,message:"News item not found."});
  res.json({success:true});
});

app.post("/api/admin/gallery", requireAdmin, (req,res) => {
  const {title,image_url} = req.body ?? {};
  if (!requireFields(req.body,["title","image_url"])) {
    return res.status(400).json({success:false,message:"Title and image URL are required."});
  }

  const result = insert(
    "INSERT INTO gallery (title,image_url) VALUES (?,?)",
    [title.trim(),image_url.trim()]
  );
  res.status(201).json({success:true,id:result.lastInsertRowid});
});

app.delete("/api/admin/gallery/:id", requireAdmin, (req,res) => {
  const result = run("DELETE FROM gallery WHERE id=?", [req.params.id]);
  if (!result.changes) return res.status(404).json({success:false,message:"Gallery item not found."});
  res.json({success:true});
});

app.use((_req,res) => {
  res.status(404).json({success:false,message:"API route not found"});
});

app.use((err,_req,res,_next) => {
  console.error(err);
  res.status(500).json({success:false,message:"Internal server error"});
});

if (IS_PRODUCTION && JWT_SECRET === "development-only-secret") {
  console.error("JWT_SECRET must be configured in production.");
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Sunshine School API: http://localhost:${PORT}`);
});
