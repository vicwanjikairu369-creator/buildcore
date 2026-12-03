export const BUILDCORE_DIVISIONS = [
  {
    id: "engineering",
    name: "Engineering, Architecture & Consultancy",
    summary: "Technical planning, design coordination, engineering review, and inspection.",
    capabilities: [
      "Structural and civil engineering coordination",
      "Architectural planning and design coordination",
      "Feasibility studies, inspections, and technical advice",
    ],
    status: "Regulated work requires appropriately qualified and registered professionals.",
  },
  {
    id: "construction",
    name: "Construction & Project Management",
    summary: "Project planning, coordination, and delivery support.",
    capabilities: [
      "Project planning and scheduling",
      "Contractor coordination and selection support",
      "Site supervision and handover coordination",
    ],
    status: "Construction professionals and service availability must be confirmed directly.",
  },
  {
    id: "supply",
    name: "BuildCore Supply",
    summary: "A planned network for construction materials, equipment, and procurement support.",
    capabilities: [
      "Building materials and aggregates",
      "Plumbing and electrical supplies",
      "Tools, equipment, and personal protective equipment",
    ],
    status: "Supplier and product listings are not currently available in the live directory.",
  },
  {
    id: "properties",
    name: "BuildCore Properties",
    summary: "Property discovery and management services for owners, clients, and professionals.",
    capabilities: [
      "Residential and commercial property",
      "Sales and rentals",
      "Property management and marketing",
    ],
    status: "Property listings are not currently available in the live directory.",
  },
  {
    id: "legal",
    name: "Legal & Contract Consultancy",
    summary: "Construction and property agreement, claims, and due diligence support.",
    capabilities: [
      "Construction contract drafting and review",
      "Claims and dispute coordination",
      "Property and project due diligence",
    ],
    status: "Legal work must be handled by appropriately qualified legal practitioners. This assistant does not provide legal advice.",
  },
  {
    id: "digital",
    name: "BuildCore Digital Solutions",
    summary: "Digital products and business systems for organisations.",
    capabilities: [
      "Websites and application development",
      "Business process automation",
      "Hosting, search optimisation, and digital support",
    ],
    status: "Project scope, pricing, and delivery availability must be confirmed directly.",
  },
  {
    id: "academy",
    name: "BuildCore Academy",
    summary: "Practical learning for technical workflows and built-environment careers.",
    capabilities: [
      "CAD and BIM learning pathways",
      "Drawing interpretation and documentation",
      "Quantity preparation and construction coordination",
    ],
    status: "Course listings are not currently available in the live directory.",
  },
  {
    id: "engiconnect",
    name: "EngiConnect",
    summary: "A professional network intended to connect clients with built-environment specialists.",
    capabilities: [
      "Professional profiles and areas of expertise",
      "Credential verification information",
      "A path from discovery to a service enquiry",
    ],
    status: "This assistant does not search for or confirm the availability of individual professionals.",
  },
] as const;

export type BuildCoreDivisionId = (typeof BUILDCORE_DIVISIONS)[number]["id"];
export type BuildCoreDivision = (typeof BUILDCORE_DIVISIONS)[number];
