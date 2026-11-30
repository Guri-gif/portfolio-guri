// All résumé content lives here. Edit this file to update the site.

export const me = {
  name: "Gursewak Singh",
  short: "Gursewak",
  role: "Full Stack Developer",
  location: "Mohali, India",
  email: "gursewxk69@gmail.com",
  linkedin: "https://www.linkedin.com/in/gursewak-singh-ab7ba92a9",
  github: "https://github.com/Guri-gif?tab=repositories",
  resume: "/resume.pdf",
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

export const stack = [
  "React",
  "Next.js",
  "Node.js",
  "Express",
  "MongoDB",
  "MySQL",
  "TypeScript",
  "Tailwind",
  "Redux",
  "Git",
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
    bg: "bg-card text-ink",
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

export const projects = [
  {
    name: "Flight Booking Portal",
    screen: "FLIGHTS",
    metric: "+40% UX & workflow",
    blurb:
      "Built the portal frontend end to end, improving UX and booking workflow by 40%.",
    tags: ["Next.js", "Context API", "Tailwind"],
    bg: "bg-teal",
  },
  {
    name: "Travel CRM",
    screen: "CRM",
    metric: "+70% efficiency",
    blurb:
      "Replaced Excel workflows with a CRM, improving efficiency by 70% and accuracy by 60%.",
    tags: ["Next.js", "Node.js", "MongoDB"],
    bg: "bg-orange",
  },
  {
    name: "Wallet & Sub-agency",
    screen: "WALLET",
    metric: "+35% engagement",
    blurb:
      "Wallet, reports, reminders and sub-agency features that lifted engagement by 35%.",
    tags: ["Next.js", "REST APIs", "Node.js"],
    bg: "bg-olive",
  },
  {
    name: "Lead & Ticketing Automation",
    screen: "LEADS",
    metric: "Automated workflows",
    blurb:
      "Lead management, payment verification and ticketing automation on a Node.js backend.",
    tags: ["Node.js", "Express", "MySQL"],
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
    style: "bg-card text-ink",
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
