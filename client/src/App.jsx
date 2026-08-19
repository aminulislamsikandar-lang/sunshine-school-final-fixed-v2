import {useState, useEffect} from "react";
import {ArrowRight,Menu,X,Phone,Mail,MapPin,ChevronDown} from "lucide-react";
import "./styles.css";

const hero="/images/hero.png";
const nav=[["Home","#home"],["About Us","#about-us"],["Programmes","#programmes"],["Why Us","#why-us"],["Contact Us","#contact"]];

function Logo(){
  return (
    <a className="logo" href="#home">
      <img
        className="school-logo"
        src="/images/logo.png"
        alt="Adarsha Senior Secondary School Logo"
      />

      <span>
        <strong>ADARSHA SENIOR SECONDARY SCHOOL</strong>
        <small>Learn · Grow · Succeed</small>
      </span>
    </a>
  );
}

function TopBar(){return <div className="topbar"><div className="topbar-inner"><div className="top-left"><span><Phone/> +91 98765 43210</span><span><Mail/> info@sunshinepublic.edu.in</span></div><div className="top-right">{nav.slice(1).map(([x,h])=><a key={x} href={h}>{x}</a>)}<a className="admin" href="/admin">Admin</a></div></div></div>}

function Header(){const[open,setOpen]=useState(false);return <><TopBar/><header><div className="header-inner"><Logo/><button className="mobile" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button><nav className={open?"open":""}>{nav.map(([x,h],i)=><a className={i===0?"active":""} key={x} href={h} onClick={()=>setOpen(false)}>{x}</a>)}<a className="admission" href="#admissions">Admissions Open <ArrowRight/></a></nav></div></header></>}

function Hero(){
  return (
    <section className="hero" id="home">
      <div className="hero-bg">
        <img src={hero} alt="Students learning at school" />
      </div>

      <div className="hero-overlay"/>

      <div className="hero-inner">
        <div className="hero-copy">

          <div className="kicker">
            <span/> WELCOME TO ADARSHA SENIOR SECONDARY SCHOOL

          </div>

          <h1>
            Where Curiosity<br/>
            Meets <em>Excellence</em>
          </h1>

          <p>
            A nurturing environment that inspires young minds to
            learn, grow and lead with confidence.
          </p>

          <div className="actions">
            <a className="primary" href="#admissions">
              Admissions Open 2025–26 <ArrowRight/>
            </a>

            <a className="secondary" href="#about-us">
              Discover Our School <ChevronDown/>
            </a>
          </div>

          <div className="trust">
            <div>
              <b>22+</b>
              <span>Years of Excellence</span>
            </div>

            <div>
              <b>4500+</b>
              <span>Students</span>
            </div>

            <div>
              <b>150+</b>
              <span>Expert Faculty</span>
            </div>
          </div>

        </div>
      </div>

      <div className="spark">✧</div>
    </section>
  );
}

function Quick(){let a=[["01","Academics","Strong foundations, innovative teaching and complete learning support.","#programmes"],["02","Admissions","Begin your child's journey with a school built around growth.","#admissions"],["03","Campus Life","A vibrant environment for learning, creativity, sports and leadership.","#why-us"]];return <section className="quick container">{a.map(([n,t,p,h])=><a href={h} className="card" key={n}><b>{n}</b><div><h2>{t}</h2><p>{p}</p><strong>Explore <ArrowRight/></strong></div></a>)}</section>}




function ApiStatus() {
  const [online,setOnline] = useState(null);

  useEffect(() => {
    fetch("/api/health")
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => setOnline(data?.status === "healthy"))
      .catch(() => setOnline(false));
  }, []);

  return <span className={`api-status ${online === null ? "checking" : online ? "online" : "offline"}`}>
    <i /> {online === null ? "Checking" : online ? "Online" : "Offline"}
  </span>;
}

function AdminLogin() {
  const [email,setEmail] = useState("admin@sunshinepublic.edu.in");
  const [password,setPassword] = useState("Admin@12345");
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);

  async function login(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email,password})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Login failed");
      localStorage.setItem("sunshine_admin_token", data.data.token);
      window.location.href = "/admin";
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return <div className="admin-page">
    <div className="admin-login-card">
      <a href="/" className="admin-back">← Back to website</a>
      <div className="admin-brand"><span>✦</span><div><b>ADARSHA SENIOR</b><small>SECONDARY SCHOOL</small></div></div>
      <span className="admin-eyebrow">ADMINISTRATION</span>
      <h1>Welcome back</h1>
      <p>Sign in to manage your school website.</p>
      <form onSubmit={login}>
        <label>Email<input value={email} onChange={e=>setEmail(e.target.value)} type="email" required /></label>
        <label>Password<input value={password} onChange={e=>setPassword(e.target.value)} type="password" required /></label>
        <button disabled={loading}>{loading ? "Signing in..." : "Sign In →"}</button>
        {error && <small className="form-error">{error}</small>}
      </form>
      <small className="demo-note">Development account is pre-seeded. Change it before production.</small>
    </div>
  </div>;
}

function AdminDashboard() {
  const [stats,setStats]=useState(null);
  const [enquiries,setEnquiries]=useState([]);
  const [error,setError]=useState("");

  const token = localStorage.getItem("sunshine_admin_token");

  async function api(path, options={}) {
    const response = await fetch(path, {
      ...options,
      headers: {
        "Content-Type":"application/json",
        ...(options.headers || {}),
        Authorization:`Bearer ${token}`
      }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Request failed");
    return data;
  }

  async function load() {
    try {
      const [s,e] = await Promise.all([
        api("/api/admin/stats"),
        api("/api/admin/enquiries")
      ]);
      setStats(s.data);
      setEnquiries(e.data);
    } catch (err) {
      setError(err.message);
      if (/token|auth|expired|account/i.test(err.message)) {
        localStorage.removeItem("adarsha_admin_token");
      }
    }
  }

  function logout() {
    localStorage.removeItem("adarsha_admin_token");
    window.location.href="/admin";
  }

  async function updateStatus(id,status) {
    try {
      await api(`/api/admin/enquiries/${id}`, {
        method:"PATCH",
        body:JSON.stringify({status})
      });
      load();
    } catch(err) { setError(err.message); }
  }

  if (!token) return <AdminLogin />;
  if (!stats && !error) {
    load();
    return <div className="admin-loading">Loading admin dashboard...</div>;
  }

  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <a href="/" className="admin-brand"><span>✦</span><div><b>ADARSHA SENIOR </b><small> SECONDARY SCHOOL</small></div></a>
      <nav>
        <a className="selected">Dashboard</a>
        <a>School Content</a>
        <a>Leadership</a>
        <a>Programmes</a>
        <a>Achievements</a>
        <a>News & Events</a>
        <a>Gallery</a>
        <a>Enquiries</a>
      </nav>
      <button onClick={logout}>Logout</button>
    </aside>

    <main className="admin-main">
      <header className="admin-top"><div><span>ADMIN PANEL</span><h1>Dashboard</h1></div><div className="admin-top-actions"><ApiStatus/><a href="/" target="_blank" rel="noreferrer">View Website ↗</a></div></header>

      {error && <div className="admin-alert">{error}</div>}

      {stats && <section className="admin-stats">
        {[
          ["New Enquiries",stats.new_enquiries,"#f15d56"],
          ["Programmes",stats.programmes,"#20b6b1"],
          ["Achievers",stats.achievers,"#9875e8"],
          ["News & Events",stats.news,"#f6c63d"],
          ["Gallery",stats.gallery,"#20b6b1"]
        ].map(([label,value,color])=><article key={label}><i style={{background:color}}/><small>{label}</small><b>{value}</b></article>)}
      </section>}

      <section className="admin-panel">
        <div className="panel-heading"><div><span>ADMISSIONS</span><h2>Recent Enquiries</h2></div><button onClick={load}>Refresh</button></div>
        {enquiries.length ? <div className="enquiry-table">
          <div className="table-head"><span>Name</span><span>Contact</span><span>Class</span><span>Message</span><span>Status</span></div>
          {enquiries.map(item=><div className="table-row" key={item.id}>
            <strong>{item.full_name}</strong>
            <span>{item.phone}<br/>{item.email}</span>
            <span>{item.class_name || "—"}</span>
            <span>{item.message || "—"}</span>
            <select value={item.status} onChange={e=>updateStatus(item.id,e.target.value)}>
              <option value="new">New</option><option value="contacted">Contacted</option><option value="resolved">Resolved</option>
            </select>
          </div>)}
        </div> : <div className="empty-state">No enquiries yet. New admission enquiries will appear here.</div>}
      </section>
    </main>
  </div>;
}

function SectionTitle({eyebrow, children}) {
  return (
    <div className="section-title">
      {eyebrow && <span>{eyebrow}</span>}
      <h2>{children}</h2>
      <i />
    </div>
  );
}

const leaders = [
  ["PRINCIPAL", "Dr. Rakesh Sharma", "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=500&q=90"],
  ["CHAIRMAN", "Mr. Arun Mehta", "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=500&q=90"],
  ["EXECUTIVE CHAIRMAN", "Mr. Rajiv Sharma", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=90"]
];

function AboutLeadership() {
  return (
    <>
      <section className="about-school container" id="about-us">
        <div className="about-image">
          <img src="https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1000&q=90" alt="School campus" />
          <div className="about-badge"><b>22+</b><span>Years of<br/>Excellence</span></div>
        </div>
        <div className="about-copy">
          <span className="eyebrow">ABOUT OUR SCHOOL</span>
          <h2>Growing minds,<br/><em>building futures.</em></h2>
          <p>Sunshine Public School is committed to creating an inspiring and inclusive learning environment where every child is encouraged to discover their strengths, develop confidence and become a responsible citizen.</p>
          <p>Our academic approach combines strong fundamentals with technology, creativity, sports and leadership opportunities.</p>
          <a className="text-link" href="#programmes">Discover Our Story <ArrowRight/></a>
        </div>
      </section>

      <section className="leadership container" id="why-us">
        <SectionTitle eyebrow="OUR LEADERSHIP">School Leadership</SectionTitle>
        <div className="leaders-grid">
          {leaders.map(([role,name,img]) => (
            <article key={role}>
              <img src={img} alt={name}/>
              <div>
                <small>{role}</small>
                <h3>{name}</h3>
                <p>“We believe education should develop knowledge, character, confidence and a lifelong love of learning.”</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

const programmes = [
  ["Adarsha Super Special Group", "Classes VI to XII", "Focused academic groups with mentoring, structured preparation and continuous assessment.", "📚"],
  ["Digital Laboratory & Classroom", "Smart Learning", "Technology-enabled classrooms that make learning visual, interactive and engaging.", "💻"],
  ["Computer Education", "Digital Skills", "Practical computer education that prepares students for a technology-driven future.", "🖥️"],
  ["Art Education", "Creative Development", "Creative activities that encourage imagination, expression and confidence.", "🎨"],
  ["Morning Assembly & NCC", "Discipline & Leadership", "Activities that develop discipline, teamwork, leadership and responsibility.", "🏅"],
  ["Science & Practical Learning", "Hands-on Education", "Experiments and projects that connect classroom concepts with real life.", "🔬"]
];

function Academics() {
  return (
    <section className="academics" id="programmes">
      <div className="container">
        <SectionTitle eyebrow="LEARN · DISCOVER · ACHIEVE">Our Academics</SectionTitle>
        <div className="programme-grid">
          {programmes.map(([title,sub,text,icon]) => (
            <article key={title}>
              <div className="programme-icon">{icon}</div>
              <div><h3>{title}</h3><small>{sub}</small><p>{text}</p><a href="#contact">Learn More <ArrowRight/></a></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const facilities = [
  ["🏫","Separate Hostel","Boys & Girls"],
  ["💻","Digital Laboratory","Smart Learning"],
  ["🖥️","Computer Education","Modern Skills"],
  ["🎨","Art Education","Creative Growth"],
  ["🏅","NCC","Leadership"],
  ["🩺","Health Check-up","Regular Care"],
  ["📚","Library","Books & Resources"],
  ["🚌","Safe Transport","Student Support"]
];

function FacilitiesStats() {
  return (
    <>
      <section className="stats">
        <div><b>4500+</b><span>Students</span></div>
        <div><b>150+</b><span>Teachers & Staff</span></div>
        <div><b>22+</b><span>Years of Excellence</span></div>
        <div><b>98%</b><span>Pass Percentage</span></div>
      </section>
      <section className="facilities container">
        <SectionTitle eyebrow="A CAMPUS BUILT FOR LEARNING">Our Facilities</SectionTitle>
        <div className="facility-grid">
          {facilities.map(([icon,title,sub]) => <article key={title}><b>{icon}</b><h3>{title}</h3><span>{sub}</span></article>)}
        </div>
      </section>
    </>
  );
}

const achievers = [
  ["Imran Hussain","F.A.A Medical College","NEET Qualified","https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=400&q=90"],
  ["Abdus Samim Mondal","Jorhat Medical College","NEET Qualified","https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=90"],
  ["Ramjan Ali","GM College, Sri Nagar","NEET Qualified","https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=90"]
];

function Achievements() {
  return (
    <section className="achievements">
      <div className="container">
        <SectionTitle eyebrow="OUR PROUD ACHIEVERS">NEET Qualified Students</SectionTitle>
        <div className="achiever-grid">
          {achievers.map(([name,college,status,img]) => <article key={name}>
            <div className="achiever-photo"><img src={img} alt={name}/><b>✓</b></div>
            <small>{status}</small><h3>{name}</h3><p>{college}</p>
            <span>Sunshine Public School Alumni</span>
          </article>)}
        </div>
      </div>
    </section>
  );
}

const events = [
  ["CAMPUS EVENT","Annual Function & Cultural Celebration","https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=90"],
  ["SPECIAL GUEST","Zubeen Garg Visits Sunshine Public School","https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=900&q=90"],
  ["ACHIEVEMENT","Award Winning Ceremony","https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=900&q=90"],
  ["SPORTS","Annual Sports Day","https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=900&q=90"]
];

function NewsEvents() {
  return <section className="news container">
    <SectionTitle eyebrow="LATEST FROM CAMPUS">Campus News & Events</SectionTitle>
    <div className="news-grid">{events.map(([cat,title,img]) => <article key={title}>
      <div><img src={img} alt={title}/><span>{cat}</span></div>
      <section><small>2025</small><h3>{title}</h3><p>Discover the latest activities, celebrations and achievements from our vibrant school community.</p><a href="#contact">Read More <ArrowRight/></a></section>
    </article>)}</div>
  </section>;
}

const gallery = [
  ["Annual Function","https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=800&q=90"],
  ["Sports Day","https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=90"],
  ["Science Exhibition","https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=90"],
  ["School Campus","https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=800&q=90"]
];

function Gallery() {
  return <section className="gallery container">
    <SectionTitle eyebrow="MEMORIES & MOMENTS">Campus Gallery</SectionTitle>
    <div className="gallery-grid">{gallery.map(([title,img]) => <article key={title}><img src={img} alt={title}/><b>{title}</b></article>)}</div>
  </section>;
}

function AdmissionsContact() {
  const [sent,setSent] = useState(false);
  const [error,setError] = useState("");

  async function submitEnquiry(e) {
    e.preventDefault();
    setSent(false);
    setError("");

    const form = new FormData(e.currentTarget);
    const payload = {
      full_name: form.get("full_name"),
      phone: form.get("phone"),
      email: form.get("email"),
      class_name: form.get("class_name"),
      message: form.get("message")
    };

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to submit enquiry.");
      setSent(true);
      e.currentTarget.reset();
    } catch (err) {
      setError(err.message || "Unable to submit enquiry.");
    }
  }

  return <section className="contact-area" id="contact">
    <div className="container contact-grid">
      <div><span className="eyebrow">GET IN TOUCH</span><h2>Admissions are open.<br/><em>Let's start a journey.</em></h2><p>For admissions, school information or campus visits, contact our team.</p>
        <div className="contact-list"><span><Phone/> +91 98765 43210</span><span><Mail/> info@sunshinepublic.edu.in</span><span><MapPin/> New Delhi, India</span></div>
      </div>
      <form onSubmit={submitEnquiry}>
        <h3>Send an Enquiry</h3>
        <div className="form-row"><input name="full_name" required placeholder="Full Name"/><input name="phone" required placeholder="Phone Number"/></div>
        <div className="form-row"><input name="email" type="email" required placeholder="Email Address"/><select name="class_name" defaultValue=""><option value="" disabled>Select Class</option><option>Nursery – V</option><option>VI – VIII</option><option>IX – X</option><option>XI – XII</option></select></div>
        <textarea name="message" rows="4" placeholder="Your message"/>
        <button>Send Enquiry <ArrowRight/></button>
        {sent && <small className="success">Thank you! Your enquiry has been received.</small>}
        {error && <small className="form-error">{error}</small>}
      </form>
    </div>
  </section>;
}

function App(){if(window.location.pathname.startsWith("/admin")) return localStorage.getItem("sunshine_admin_token") ? <AdminDashboard/> : <AdminLogin/>; return <><Header/><main><Hero/><Quick/><AboutLeadership/><Academics/><FacilitiesStats/><Achievements/><NewsEvents/><Gallery/><section className="admission-strip container" id="admissions"><div><b>Admissions Open 2025–26</b><span>Give your child a joyful, safe and inspiring place to learn and grow.</span></div><a href="#contact">Enquire Now <ArrowRight/></a></section></main><AdmissionsContact/><footer><div className="container"><b>Sunshine Public School</b><span>Learn · Grow · Succeed</span><span>© 2025 All Rights Reserved</span><ApiStatus/></div></footer></>}
export default App;