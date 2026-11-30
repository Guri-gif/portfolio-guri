import { siExpress, siGit, siMongodb, siMysql, siNextdotjs, siNodedotjs, siReact, siRedux, siTailwindcss, siTypescript } from "simple-icons";

// All résumé content lives here. Edit this file to update the site.

export const me = {
  name: "Gursewak Singh",
  short: "Gursewak",
  role: "Full Stack Developer",
  location: "Mohali, India",
  email: "gursewxk69@gmail.com",
  linkedin: "https://www.linkedin.com/in/gursewak-singh-ab7ba92a9",
  github: "https://github.com/Guri-gif?tab=repositories",
  summary: {
    lead: "I build fast, scalable web apps with Next.js and the MERN stack,",
    rest: " from a Flight Booking Portal to a Travel CRM that replaced Excel workflows. Clean code, lean APIs, responsive UI.",
  },
  interests: ["Music", "Football", "Gaming", "Travelling"],
};

export const stats = [
  { value: "70%", label: "Efficiency gain from the Travel CRM" },
  { value: "40%", label: "Faster load times with Node + Next.js" },
  { value: "35%", label: "More engagement from new portal features" },
];

// real brand marks (simple-icons, CC0): 24×24 SVG path + official hex colour
export const stack = [
  { name: "React", icon: siReact },
  { name: "Next.js", icon: siNextdotjs },
  { name: "Node.js", icon: siNodedotjs },
  { name: "Express", icon: siExpress },
  { name: "MongoDB", icon: siMongodb },
  { name: "MySQL", icon: siMysql },
  { name: "TypeScript", icon: siTypescript },
  { name: "Tailwind", icon: siTailwindcss },
  { name: "Redux", icon: siRedux },
  { name: "Git", icon: siGit },
];

export const values = [
  {
    title: "Clean code. Always.",
    body: "Readable components and predictable state, so the next developer (or me in six months) can move fast.",
    bg: "bg-orange text-white",
  },
  {
    title: "APIs that don't repeat themselves.",
    body: "Optimised state and API handling with Context API, cutting redundant calls by 25%.",
    bg: "bg-card text-fg",
  },
  {
    title: "Every screen size.",
    body: "Responsive UI built with Tailwind CSS that feels right from phone to wide monitor.",
    bg: "bg-olive text-white",
  },
  {
    title: "Front to back. One dev.",
    body: "Next.js on the front, Node.js and Express behind it, MongoDB or MySQL underneath. I ship the whole feature.",
    bg: "bg-ink text-white",
  },
];

// Real products (screens captured from the live apps; customer data, IDs and amounts blurred).
// Internal admin/CRM URLs are deliberately not shown publicly.
export const projects = [
  {
    name: "Flight Booking Portal",
    product: "VoloExpert · B2B agent portal",
    screen: "FLIGHTS",
    metric: "+40% UX & workflow",
    blurb: "The agent-facing booking portal for Travel Experts. Built the frontend end to end, improving UX and booking workflow by 40%.",
    tags: ["Next.js", "Context API", "Tailwind"],
    features: ["Agency wallet", "One-way / return search", "Flight calendar", "Payment reminders", "PDF + Excel reports", "EN · IT · FR", "Dark / light theme", "Guided tutorial"],
    shots: [
      { src: "/work/volo-dashboard.jpg", label: "Agent dashboard" },
      { src: "/work/volo-search.jpg", label: "Flight search" },
      { src: "/work/volo-calendar.jpg", label: "Flight calendar" },
      { src: "/work/volo-reports.jpg", label: "Reports & exports" },
    ],
    url: "voloexpert.com",
    bg: "bg-teal",
  },
  {
    name: "Travel CRM",
    product: "Airdesk CRM · sales & finance",
    screen: "CRM",
    metric: "+70% efficiency",
    blurb: "Replaced Excel workflows with a CRM for the sales and finance teams, improving efficiency by 70% and accuracy by 60%.",
    tags: ["Next.js", "Node.js", "MongoDB"],
    features: ["10k+ leads managed", "Call targets", "Installment dues", "Built-in dialpad", "Team chats", "Escalations", "Excel export"],
    shots: [
      { src: "/work/crm-dashboard.jpg", label: "CRM dashboard" },
      { src: "/work/crm-dialpad.jpg", label: "Built-in softphone" },
    ],
    url: "Airdesk CRM",
    bg: "bg-orange",
  },
  {
    name: "Flight Admin Console",
    product: "Travel Experts · operations",
    screen: "ADMIN",
    metric: "+35% engagement",
    blurb: "The operations console behind the portal: agencies and sub-agencies, wallet top-ups, seat capacity, recurring flight groups, rules, finance and audit logs.",
    tags: ["Next.js", "REST APIs", "Node.js"],
    features: ["Agency + sub-agency mgmt", "Wallet top-up approvals", "Seat capacity", "Recurring flight groups", "Date-change requests", "Rules engine", "Audit logs + permissions"],
    shots: [
      { src: "/work/admin-dashboard.jpg", label: "Operations dashboard" },
      { src: "/work/admin-seats.jpg", label: "Seat capacity" },
      { src: "/work/admin-groups.jpg", label: "Flight groups" },
    ],
    url: "Admin console",
    bg: "bg-olive",
  },
  {
    name: "Lead & Ticketing Automation",
    product: "Airdesk CRM · automation",
    screen: "LEADS",
    metric: "Automated workflows",
    blurb: "Lead management, payment verification and ticketing automation on a Node.js backend, with ticket-sales and incentive analytics.",
    tags: ["Node.js", "Express", "MySQL"],
    features: ["Lead pipeline", "Payment verification", "Auto ticketing", "Paid / partial / refunded", "Agent incentives", "Lost-reason analytics"],
    shots: [{ src: "/work/crm-reports.jpg", label: "Ticket sales & incentives" }],
    url: "Airdesk CRM",
    bg: "bg-ink",
  },
];

export const skills = [
  {
    name: "Frontend",
    items: ["HTML", "Tailwind CSS", "JavaScript", "TypeScript", "React.js", "Redux", "Next.js"],
  },
  { name: "Backend", items: ["Node.js", "Express.js", "REST APIs"] },
  { name: "Database", items: ["MongoDB", "MySQL"] },
  { name: "Git & Workflow", items: ["Git", "GitHub", "Deployment", "Debugging"] },
];

export const experience = [
  {
    kicker: "Training",
    title: "MERN Stack Trainee",
    org: "Pisoft Informatics, Mohali",
    dates: "01/2025 – 06/2025",
    points: [
      "Industrial training in MongoDB, Express.js, React and Node.js",
      "Built full-stack modules with REST APIs, UI components and DB structures",
      "Hands-on deployment, debugging and production workflows",
    ],
    style: "bg-card text-fg",
  },
  {
    kicker: "Current",
    title: "Full Stack Web Developer",
    org: "Airdesk Solutions, Kharar",
    dates: "07/2025 – Present",
    points: [
      "Flight Booking Portal frontend, +40% UX and workflow",
      "Travel CRM replacing Excel, +70% efficiency, +60% accuracy",
      "Lead management, payment verification, ticketing automation",
      "Node.js backend with Next.js, 40% faster load times",
    ],
    style: "bg-orange text-white",
  },
  {
    kicker: "Education",
    title: "B.Tech, E.C.M",
    org: "Punjabi University, Patiala",
    dates: "Graduated 11/2025",
    points: ["Bachelor of Technology in E.C.M", "Built on through MERN training and full-time work"],
    style: "bg-ink text-white",
  },
];
