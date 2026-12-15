"use strict";

// Static, reviewable descriptions of the reference design, not AWS inventory.
const resources = {
  internet: {
    icon: "globe", color: "blue", service: "VPC", name: "Internet gateway",
    title: "Internet gateway", module: "networking",
    description: "The public route table points to the internet gateway. Each private subnet has its own route table.",
    fields: { VPC: "10.10.0.0/16", Destination: "0.0.0.0/0", "Public subnets": "2", "NAT by default": "Off" }
  },
  alb: {
    icon: "balance", color: "purple", service: "ELB", name: "Load balancer",
    title: "Application Load Balancer", module: "compute",
    description: "The load balancer spans both public subnets. It forwards requests to the two private application instances.",
    fields: { Scheme: "Internet-facing", Listener: "HTTP · 80", "Target port": "8000", "Health check": "/health" }
  },
  events: {
    icon: "service", color: "blue", service: "AWS", name: "API activity",
    title: "Management events", module: "logging",
    description: "The trail records management operations across regions, including global service events.",
    fields: { Reads: "Included", Writes: "Included", "Global services": "Included" }
  },
  trail: {
    icon: "audit", color: "purple", service: "AWS", name: "CloudTrail",
    title: "AWS CloudTrail", module: "logging",
    description: "CloudTrail records read and write activity. It sends an archive to S3 and a searchable copy to CloudWatch.",
    fields: { Scope: "Multi-region", "Event type": "Management", "Log validation": "Enabled", "Terraform default": "On" }
  },
  s3: {
    icon: "storage", color: "green", service: "Amazon S3", name: "Log archive",
    title: "S3 audit bucket", module: "logging",
    description: "The versioned audit bucket blocks public access and denies insecure transport. Its policy grants scoped delivery to CloudTrail.",
    fields: { Encryption: "AES256", "Standard-IA after": "90 days", Expiration: "365 days", "Noncurrent versions": "90 days" }
  },
  logs: {
    icon: "logs", color: "pink", service: "CloudWatch", name: "Log group",
    title: "CloudWatch Logs", module: "logging",
    description: "A dedicated delivery role lets the trail write events to a log group for investigation.",
    fields: { Retention: "90 days", Source: "CloudTrail", "Role trust": "CloudTrail" }
  },
  actions: {
    icon: "service", color: "blue", service: "GitHub", name: "Actions",
    title: "GitHub Actions", module: "iam",
    description: "The validation workflows run without AWS credentials. A repository can optionally be trusted for a future deployment.",
    fields: { "Trusted branch": "main", "Repository default": "Unset", "Trust by default": "Off" }
  },
  federation: {
    icon: "identity", color: "purple", service: "OpenID Connect", name: "OIDC provider",
    title: "OpenID Connect", module: "iam",
    description: "The optional provider trusts GitHub as an identity issuer. The IAM role restricts the audience and repository branch.",
    fields: { Audience: "sts.amazonaws.com", Issuer: "GitHub", "Trusted branch": "main" }
  },
  deploy: {
    icon: "lock", color: "pink", service: "IAM", name: "GitHub role",
    title: "GitHub IAM role", module: "iam",
    description: "The optional role can be assumed with a matching web identity. It starts without deployment permissions.",
    fields: { Federation: "OIDC", "Attached policies": "None", "Enabled by default": "No" }
  },
  host: {
    icon: "chip", color: "orange", service: "EC2", name: "Private host",
    title: "EC2 instance", module: "compute",
    description: "The application host uses an instance profile for temporary role credentials. Session Manager replaces direct SSH access.",
    fields: { "Public IP": "None", IMDSv2: "Required", "SSH ingress": "None" }
  },
  profile: {
    icon: "identity", color: "purple", service: "IAM", name: "Instance profile",
    title: "EC2 instance profile", module: "iam",
    description: "The profile associates the application role with each private host when compute is enabled.",
    fields: { "Trusted service": "EC2", "Role count": "1" }
  },
  role: {
    icon: "lock", color: "pink", service: "IAM", name: "Application role",
    title: "Application role", module: "iam",
    description: "The instance role grants Systems Manager access only. It has no permission to read the audit bucket.",
    fields: { "Managed policy": "SSM instance core", "Audit bucket": "No access", "Trusted service": "EC2" }
  }
};
for (const [zone, subnet] of [["A", "10.10.10.0/24"], ["B", "10.10.20.0/24"]]) {
  resources[zone] = {
    ...resources.host, service: "Amazon EC2", name: "App " + zone,
    title: "Application " + zone, description: "The private application instance accepts requests only from the load balancer security group. It has no public IP address.",
    fields: { Subnet: subnet, "Instance type": "t3.micro", "Root volume": "8 GiB · encrypted", "Metadata": "IMDSv2 required" }
  };
}

const byId = (id) => document.getElementById(id);
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const badge = (item) => `<span class="icon ${item.color}">${icon(item.icon)}</span>`;
const source = (item) => `https://github.com/Helios200/CloudSec-Lab/blob/main/terraform/modules/${item.module}/main.tf`;

function node(id, position) {
  const item = resources[id];
  return `<button class="node ${position}" data-resource="${id}" aria-controls="inspector">
    ${badge(item)}<span><small>${item.service}</small>${item.name}</span></button>`;
}

function inspect(id) {
  for (const button of document.querySelectorAll("[data-resource]")) {
    button.setAttribute("aria-pressed", button.dataset.resource === id);
  }
  const item = resources[id];
  byId("inspector").innerHTML = `
    <div class="inspector-header">${badge(item)}<div><small>${item.service}</small><h2>${item.title}</h2></div></div>
    <p>${item.description}</p>
    <dl>${Object.entries(item.fields).map(([key, value]) =>
      `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("")}</dl>
    <a class="source" href="${source(item)}" target="_blank" rel="noopener noreferrer">Terraform source ${icon("external")}</a>`;
}
byId("diagram").addEventListener("click", (event) => {
  const button = event.target.closest("[data-resource]");
  if (button) inspect(button.dataset.resource);
});

const subnet = (type, zone, mask) => `
  <div class="subnet ${type} zone-${zone}">
    <span>${icon(type === "public" ? "globe" : "lock")}${type} ${zone}</span>
    <code>${mask}</code>
  </div>`;

// Keep the connector coordinates paired with node centers in the desktop and
// narrow diagram layouts. The labels stay as selectable, accessible HTML.
const fork = `<svg class="lines wide" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true">
    <path d="M85 250H360M360 250H550Q570 250 570 230V190Q570 170 590 170H785M550 250Q570 250 570 270V310Q570 330 590 330H785"/>
    <path class="arrows" d="m211 243 11 7-11 7M638 163l11 7-11 7M638 323l11 7-11 7"/>
  </svg>
  <svg class="lines narrow" viewBox="0 0 400 500" preserveAspectRatio="none" aria-hidden="true">
    <path d="M200 40V286Q200 298 188 298H118Q106 298 106 310V394M200 286Q200 298 212 298H282Q294 298 294 310V394"/>
    <path class="arrows" d="m194 135 6 9 6-9M100 311l6 9 6-9M288 311l6 9 6-9"/>
  </svg>`;

const views = {
  network: {
    label: "Application request path with optional compute enabled",
    selection: "alb",
    note: "Optional compute is shown. Terraform disables compute and NAT by default.",
    draw: () => `
      <div class="boundary"><span>${icon("cloud")} VPC <code>10.10.0.0/16</code></span></div>
      ${subnet("public", "A", "10.10.1.0/24")}${subnet("public", "B", "10.10.2.0/24")}
      ${subnet("private", "A", resources.A.fields.Subnet)}${subnet("private", "B", resources.B.fields.Subnet)}
      ${fork}
      <button class="gateway" data-resource="internet" aria-controls="inspector">
        ${badge(resources.internet)}<span>Internet</span>
      </button>
      ${node("alb", "middle")}${node("A", "upper")}${node("B", "lower")}`
  },
  audit: {
    label: "Management events sent to CloudTrail and delivered to S3 and CloudWatch Logs",
    selection: "trail",
    note: "CloudTrail is enabled by default. GuardDuty operates independently of this delivery path.",
    draw: () => `${fork}${node("events", "entry")}${node("trail", "middle")}${node("s3", "upper")}${node("logs", "lower")}`
  },
  identity: {
    label: "Separate trust relationships for GitHub Actions and EC2",
    selection: "federation",
    note: "GitHub federation is optional. The application role is independent of the GitHub role.",
    draw: () => `<section><h3>Delivery · Optional</h3><div class="chain">${node("actions", "")}${node("federation", "")}${node("deploy", "")}</div></section>
      <section><h3>Workload</h3><div class="chain">${node("host", "")}${node("profile", "")}${node("role", "")}</div></section>`
  }
};

const endpoints = [
  { path: "/", label: "Service identity", expected: { application: "CloudSec-Lab", status: "running" } },
  { path: "/health", label: "Health check", expected: { status: "healthy" } },
  { path: "/security-info", label: "Security properties", expected: {
    environment: "cloudsec-lab", architecture: "private-backend", secrets_in_source: false
  } }
];
let current = 0;

async function check(endpoint) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(endpoint.path, {
      cache: "no-store", signal: controller.signal, redirect: "error"
    });
    const value = await response.json();
    const expected = endpoint.expected;
    const passed = response.status === 200 && value !== null && typeof value === "object" &&
      Object.keys(value).length === Object.keys(expected).length &&
      Object.keys(expected).every(key => value[key] === expected[key]);
    return { code: response.status, value, passed };
  } catch {
    return { passed: false, value: null };
  } finally {
    clearTimeout(timeout);
  }
}

function showHealth(result) {
  const health = byId("health");
  health.dataset.state = result.passed ? "good" : "failed";
  health.querySelector("span").textContent = result.passed ? "Local API healthy" : "Local API check failed";
}

function showResponse() {
  const endpoint = endpoints[current];
  const result = endpoint.result;
  for (const button of byId("endpoints").children) {
    button.setAttribute("aria-pressed", button.dataset.path === endpoint.path);
  }
  byId("response").innerHTML = `
    <h2>${endpoint.label}</h2><p><b>GET</b> <code>${endpoint.path}</code></p>
    <h3>Response ${result?.code || ""}</h3><pre></pre>
    <h3>Expected · HTTP 200</h3><pre>${JSON.stringify(endpoint.expected, null, 2)}</pre>`;
  byId("response").querySelector("pre").textContent = !result ? "Checking…" :
    !result.code ? "No JSON response. Check the local service and try again." : JSON.stringify(result.value, null, 2);
}

function renderChecks() {
  byId("endpoints").replaceChildren();
  endpoints.forEach((endpoint, index) => {
    const button = document.createElement("button");
    button.dataset.path = endpoint.path;
    button.innerHTML = `<b>GET</b> <code>${endpoint.path}</code><span>${
      !endpoint.result ? "…" : endpoint.result.passed ? "Pass" : "Fail"}</span>`;
    if (endpoint.result) button.dataset.state = endpoint.result.passed ? "good" : "failed";
    button.addEventListener("click", () => { current = index; showResponse(); });
    byId("endpoints").append(button);
  });
  showResponse();
}

async function checkContracts() {
  const button = byId("refresh");
  if (button.disabled) return;
  button.disabled = true;
  byId("summary").textContent = "Checking responses…";
  for (const endpoint of endpoints) delete endpoint.result;
  renderChecks();
  const results = await Promise.all(endpoints.map(check));
  endpoints.forEach((endpoint, index) => { endpoint.result = results[index]; });
  showHealth(results[1]);
  byId("summary").textContent = results.filter(r => r.passed).length + " of 3 responses match";
  renderChecks();
  button.disabled = false;
}

function route() {
  const hash = location.hash.slice(1);
  const key = Object.hasOwn(views, hash) ? hash : "network";
  const api = hash === "api";
  for (const link of document.querySelectorAll("nav a")) {
    const active = link.id === "map-nav" ? !api : link.hash === "#" + (api ? "api" : key);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  byId("contracts").hidden = !api;
  byId("architecture").hidden = api;
  if (api) {
    checkContracts();
  } else {
    const view = views[key];
    const diagram = byId("diagram");
    diagram.className = key;
    diagram.innerHTML = view.draw();
    diagram.setAttribute("aria-label", view.label);
    byId("note").textContent = view.note;
    inspect(view.selection);
  }
}

byId("refresh").addEventListener("click", checkContracts);
window.addEventListener("hashchange", route);
if (location.hash !== "#api") check(endpoints[1]).then(showHealth);
route();
