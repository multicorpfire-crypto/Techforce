import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  employees: defineTable({
    name: v.string(),
    role: v.string(),
    salary: v.number(),
    billableRate: v.number(),
    homeZip: v.string(),
    certifications: v.array(v.string()),
    allowedShopDays: v.number(),
    shopDaysUsedYtd: v.number(),
    allowedTrainingDays: v.number(),
    trainingDaysUsedYtd: v.number(),
    utilizationPct: v.number(),
    isActive: v.boolean(),
    hourlyRate: v.optional(v.number()),
    hoursPerDay: v.optional(v.number()),
    sfTechnicianId: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    territory: v.optional(v.string()),
    hireDate: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),

  parentAccounts: defineTable({
    name:           v.string(),
    contactName:    v.optional(v.string()),
    contactPhone:   v.optional(v.string()),
    contactEmail:   v.optional(v.string()),
    website:        v.optional(v.string()),
    industry:       v.optional(v.string()),
    notes:          v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),

  customers: defineTable({
    name: v.string(),
    facilityType: v.string(),
    address: v.string(),
    contactName: v.string(),
    contactPhone: v.string(),
    contactEmail: v.optional(v.string()),
    inspectionFrequency: v.string(),
    isActive: v.boolean(),
    sfAccountNumber: v.optional(v.string()),
    paymentTerms: v.optional(v.string()),
    tags: v.optional(v.string()),
    creditRating: v.optional(v.string()),
    notes: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
    parentAccountId: v.optional(v.id("parentAccounts")),
  }).index("by_org", ["organizationId"])
    .index("by_parent", ["parentAccountId"]),

  customerLocations: defineTable({
    customerId: v.id("customers"),
    name: v.string(),
    address: v.string(),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    isPrimary: v.boolean(),
    sfLocationId: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    zipCode: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    territory: v.optional(v.string()),
    gateCode: v.optional(v.string()),
    taxRate: v.optional(v.number()),
    notes: v.optional(v.string()),
  }).index("by_customer", ["customerId"]),

  customerPricing: defineTable({
    customerId: v.id("customers"),
    serviceType: v.string(),
    customerRate: v.number(),
    standardRate: v.number(),
    unit: v.string(),
  }).index("by_customer", ["customerId"]),

  jobs: defineTable({
    customerId: v.id("customers"),
    employeeId: v.optional(v.id("employees")),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    serviceType: v.string(),
    jobName: v.optional(v.string()),
    recurringFrequency: v.optional(v.string()),
    status: v.string(),
    priority: v.string(),
    scheduledDate: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    scheduledTime: v.optional(v.string()),
    revenue: v.number(),
    quantity: v.number(),
    notes: v.optional(v.string()),
    requiresFollowUp: v.boolean(),
    followUpConfirmed: v.boolean(),
    certificationRequired: v.string(),
    nonComplianceReason: v.optional(v.string()),
    nonComplianceNotifiedAt: v.optional(v.number()),
    additionalEmployeeIds: v.optional(v.array(v.id("employees"))),
    returnReason: v.optional(v.string()),
    rescheduleReason: v.optional(v.string()),
    sfJobNumber: v.optional(v.string()),
    sfEstimateNumber: v.optional(v.string()),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    address: v.optional(v.string()),
    territory: v.optional(v.string()),
    completedDate: v.optional(v.string()),
    duration: v.optional(v.number()),
    source: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  })
    .index("by_customer", ["customerId"])
    .index("by_employee", ["employeeId"])
    .index("by_status", ["status"])
    .index("by_date", ["scheduledDate"])
    .index("by_org", ["organizationId"]),

  openJobs: defineTable({
    title: v.string(),
    clientName: v.string(),
    clientAddress: v.optional(v.string()),
    zipCode: v.optional(v.string()),
    certRequired: v.string(),
    priority: v.string(),
    customerId: v.optional(v.id("customers")),
    assignedEmployeeId: v.optional(v.id("employees")),
    coTechnicianIds: v.optional(v.array(v.id("employees"))),
    notes: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),

  recurringSchedules: defineTable({
    customerId: v.id("customers"),
    employeeId: v.optional(v.id("employees")),
    serviceType: v.string(),
    intervalType: v.string(),
    customDays: v.optional(v.number()),
    startDate: v.string(),
    nextOccurrence: v.string(),
    status: v.string(),
    revenue: v.number(),
    notes: v.optional(v.string()),
    autoSchedule: v.optional(v.boolean()),
    promptDaysBefore: v.optional(v.number()),
    locationAddress: v.optional(v.string()),
    nfpaCode: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_customer", ["customerId"])
    .index("by_org", ["organizationId"]),

  invoices: defineTable({
    invoiceNumber: v.string(),
    customerId: v.id("customers"),
    jobId: v.optional(v.id("jobs")),
    techId: v.optional(v.id("employees")),
    lineItems: v.array(
      v.object({
        service: v.string(),
        partNo: v.optional(v.string()),
        quantity: v.number(),
        rate: v.number(),
        total: v.number(),
      })
    ),
    totalAmount: v.number(),
    status: v.string(),
    notes: v.optional(v.string()),
    customerAddress: v.optional(v.string()),
    poNumber: v.optional(v.string()),
    scheduledDate: v.optional(v.string()),
    generatedAt: v.optional(v.string()),
    paidAt: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    sfInvoiceNumber: v.optional(v.string()),
    sfJobNumber: v.optional(v.string()),
    paymentMethod: v.optional(v.string()),
    paymentDate: v.optional(v.string()),
    paymentsApplied: v.optional(v.number()),
    totalDue: v.optional(v.number()),
    taxTotal: v.optional(v.number()),
    organizationId: v.optional(v.id("organizations")),
  })
    .index("by_customer", ["customerId"])
    .index("by_job", ["jobId"])
    .index("by_status", ["status"])
    .index("by_org", ["organizationId"]),

  activityFeed: defineTable({
    type: v.string(),
    description: v.string(),
    entityId: v.optional(v.string()),
    entityType: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
    createdAt: v.number(),
  })
    .index("by_org", ["organizationId"])
    .index("by_org_time", ["organizationId", "createdAt"]),

  invoiceTemplate: defineTable({
    companyName: v.string(),
    address: v.string(),
    phone: v.string(),
    logoUrl: v.optional(v.string()),
    defaultLineItems: v.optional(v.array(v.object({
      description: v.string(),
      partNo: v.optional(v.string()),
    }))),
  }),

  jobDocuments: defineTable({
    jobId: v.id("jobs"),
    name: v.string(),
    fileType: v.string(),
    dataUrl: v.string(),
    uploadedAt: v.number(),
    uploadedBy: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    docType: v.optional(v.string()), // "photo" | "document"
  }).index("by_job", ["jobId"]),

  timeOffRequests: defineTable({
    employeeId: v.id("employees"),
    requestedDate: v.string(),
    endDate: v.optional(v.string()),
    type: v.string(),
    reason: v.optional(v.string()),
    notes: v.optional(v.string()),
    status: v.string(),
    denialReason: v.optional(v.string()),
    reviewedBy: v.optional(v.string()),
    reviewNote: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_employee", ["employeeId"])
    .index("by_org", ["organizationId"]),

  vans: defineTable({
    name: v.string(),
    licensePlate: v.string(),
    make: v.string(),
    model: v.string(),
    year: v.number(),
    color: v.string(),
    assignedEmployeeId: v.optional(v.id("employees")),
    gpsTrackerId: v.optional(v.string()),
    gpsTrackerSerial: v.optional(v.string()),
    gpsTrackerModel: v.optional(v.string()),
    gpsTrackerInstalledAt: v.optional(v.number()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    speed: v.number(),
    heading: v.number(),
    lastLocationUpdate: v.optional(v.number()),
    status: v.string(),
    notes: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),

  equipment: defineTable({
    sfEquipmentId: v.optional(v.string()),
    customerId: v.id("customers"),
    locationId: v.optional(v.id("customerLocations")),
    customerName: v.optional(v.string()),
    locationName: v.optional(v.string()),
    locationAddress: v.optional(v.string()),
    equipmentType: v.string(),
    agentType: v.optional(v.string()),
    size: v.optional(v.string()),
    pressureType: v.optional(v.string()),
    manufacturer: v.optional(v.string()),
    modelNumber: v.optional(v.string()),
    serialNumber: v.optional(v.string()),
    manufactureDate: v.optional(v.string()),
    lastInspectionDate: v.optional(v.string()),
    nextInspectionDue: v.optional(v.string()),
    last6YearService: v.optional(v.string()),
    lastHydroTest: v.optional(v.string()),
    condition: v.optional(v.string()),
    floorLocationDetail: v.optional(v.string()),
    barcode: v.optional(v.string()),
    notes: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  })
    .index("by_customer", ["customerId"])
    .index("by_location", ["locationId"])
    .index("by_org", ["organizationId"]),

  appointments: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    date: v.string(),
    startTime: v.string(),
    endTime: v.optional(v.string()),
    type: v.string(),
    participants: v.optional(v.string()),
    location: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdBy: v.optional(v.string()),
    calendarOwner: v.string(),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_date", ["date"])
    .index("by_org", ["organizationId"]),

  tasks: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    createdBy: v.string(),
    createdByRole: v.string(),
    assignedTo: v.optional(v.string()),
    priority: v.string(),
    status: v.string(),
    dueDate: v.optional(v.string()),
    jobId: v.optional(v.id("jobs")),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),

  serviceRequests: defineTable({
    customerId:     v.id("customers"),
    serviceType:    v.string(),
    urgency:        v.string(),
    description:    v.optional(v.string()),
    status:         v.string(),
    fulfilledJobId: v.optional(v.id("jobs")),
    locationName:   v.optional(v.string()),
    preferredDate:  v.optional(v.string()),
    managerNote:    v.optional(v.string()),
    contactName:    v.optional(v.string()),
    contactPhone:   v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_customer", ["customerId"])
    .index("by_org",      ["organizationId"]),

  timeEntries: defineTable({
    employeeId: v.id("employees"),
    empName: v.string(),
    type: v.union(v.literal("in"), v.literal("out")),
    timestamp: v.string(),
    date: v.string(),
    location: v.optional(v.string()),
  })
    .index("by_employee", ["employeeId"])
    .index("by_date", ["date"])
    .index("by_employee_date", ["employeeId", "date"]),

  conversations: defineTable({
    title: v.optional(v.string()),
    ownerRole: v.optional(v.string()),
  }).index("by_role", ["ownerRole"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    role: v.string(),
    content: v.string(),
  }).index("by_conversation", ["conversationId"]),

  directMessages: defineTable({
    threadId: v.string(),
    fromName: v.string(),
    fromRole: v.string(),
    toName: v.string(),
    toRole: v.string(),
    content: v.string(),
    readByReceiver: v.optional(v.boolean()),
  })
    .index("by_thread", ["threadId"])
    .index("by_recipient", ["toName"]),

  catalogState: defineTable({
    data: v.string(),
  }),

  jobStatuses: defineTable({
    key: v.string(),
    label: v.string(),
    color: v.string(),
    bgColor: v.string(),
    borderColor: v.string(),
    isSystem: v.boolean(),
    isActive: v.boolean(),
    order: v.number(),
    description: v.optional(v.string()),
  }).index("by_key", ["key"]).index("by_order", ["order"]),

  serviceTypes: defineTable({
    key: v.string(),
    label: v.string(),
    order: v.number(),
    isActive: v.boolean(),
    description: v.optional(v.string()),
  }).index("by_key", ["key"]).index("by_order", ["order"]),

  estimates: defineTable({
    customerId: v.id("customers"),
    customerName: v.string(),
    contactName: v.optional(v.string()),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    locationAddress: v.optional(v.string()),
    sfEstimateId: v.optional(v.string()),
    assignedToId: v.optional(v.id("employees")),
    assignedToName: v.optional(v.string()),
    status: v.string(),
    lineItems: v.array(v.object({
      id: v.string(),
      service: v.string(),
      description: v.string(),
      qty: v.number(),
      unitPrice: v.number(),
    })),
    notes: v.optional(v.string()),
    taxPct: v.number(),
    validUntil: v.optional(v.string()),
    sentDate: v.optional(v.string()),
    acceptedDate: v.optional(v.string()),
    convertedJobId: v.optional(v.id("jobs")),
    organizationId: v.optional(v.id("organizations")),
  })
    .index("by_customer", ["customerId"])
    .index("by_status", ["status"])
    .index("by_org", ["organizationId"])
    .index("by_location", ["locationId"]),

  inventory: defineTable({
    name: v.string(),
    sku: v.optional(v.string()),
    category: v.string(),
    description: v.optional(v.string()),
    quantity: v.number(),
    unitCost: v.number(),
    unitPrice: v.optional(v.number()),
    reorderPoint: v.optional(v.number()),
    supplier: v.optional(v.string()),
    partNumber: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    locationId: v.optional(v.id("customerLocations")),
    sfInventoryId: v.optional(v.string()),
    notes: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  })
    .index("by_category", ["category"])
    .index("by_org", ["organizationId"])
    .index("by_customer", ["customerId"])
    .index("by_location", ["locationId"]),

  // ── ORGANIZATIONS (multi-company) ────────────────────────────────────────────
  organizations: defineTable({
    name: v.string(),
    slug: v.optional(v.string()),
    ownerUserId: v.optional(v.string()),
    plan: v.string(),        // free | starter | pro | enterprise
    status: v.string(),      // active | suspended | trial | cancelled
    trialEndsAt: v.optional(v.number()),
    billingEmail: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
    website: v.optional(v.string()),
    industry: v.optional(v.string()),
    maxUsers: v.optional(v.number()),
    logoUrl: v.optional(v.string()),
    createdAt: v.number(),
    suspendedAt: v.optional(v.number()),
    suspendReason: v.optional(v.string()),
    monthlyRevenue: v.optional(v.number()),
    notes: v.optional(v.string()),
  })
    .index("by_slug",   ["slug"])
    .index("by_owner",  ["ownerUserId"])
    .index("by_plan",   ["plan"])
    .index("by_status", ["status"]),

  // ── INVITATIONS ───────────────────────────────────────────────────────────────
  invitations: defineTable({
    organizationId: v.id("organizations"),
    orgName: v.string(),
    email: v.string(),
    role: v.string(),
    invitedBy: v.string(),
    invitedByName: v.string(),
    token: v.string(),
    status: v.string(), // pending | accepted | expired | cancelled
    expiresAt: v.number(),
    acceptedAt: v.optional(v.number()),
    acceptedUserId: v.optional(v.string()),
  })
    .index("by_token",  ["token"])
    .index("by_org",    ["organizationId"])
    .index("by_email",  ["email"])
    .index("by_status", ["status"]),

  // ── USER ACCOUNTS ─────────────────────────────────────────────────────────────
  users: defineTable({
    name:             v.string(),
    email:            v.string(),
    passwordHash:     v.string(),
    role:             v.string(), // superadmin | manager | supervisor | technician | customer
    status:           v.string(), // active | pending | suspended
    organizationId:   v.optional(v.id("organizations")),
    linkedEmployeeId: v.optional(v.id("employees")),
    linkedCustomerId: v.optional(v.id("customers")),
    lastLoginAt:      v.optional(v.number()),
    createdAt:        v.number(),
    approvedBy:       v.optional(v.string()),
    isOrgOwner:       v.optional(v.boolean()),
  })
    .index("by_email",  ["email"])
    .index("by_status", ["status"])
    .index("by_role",   ["role"])
    .index("by_org",    ["organizationId"]),

  // ── API KEYS ──────────────────────────────────────────────────────────────────
  apiKeys: defineTable({
    name:           v.string(),
    keyHash:        v.string(),
    keyPrefix:      v.string(),
    permissions:    v.array(v.string()),
    createdBy:      v.string(),
    organizationId: v.optional(v.id("organizations")),
    lastUsedAt:     v.optional(v.number()),
    isActive:       v.boolean(),
    expiresAt:      v.optional(v.number()),
    callCount:      v.number(),
  })
    .index("by_prefix", ["keyPrefix"])
    .index("by_hash",   ["keyHash"])
    .index("by_org",    ["organizationId"]),

  // ── WEBHOOKS ──────────────────────────────────────────────────────────────────
  webhooks: defineTable({
    name:            v.string(),
    url:             v.string(),
    events:          v.array(v.string()),
    secret:          v.string(),
    isActive:        v.boolean(),
    createdBy:       v.string(),
    organizationId:  v.optional(v.id("organizations")),
    lastTriggeredAt: v.optional(v.number()),
    successCount:    v.number(),
    failureCount:    v.number(),
  })
    .index("by_active", ["isActive"])
    .index("by_org",    ["organizationId"]),

  // ── WEBHOOK DELIVERY LOG ──────────────────────────────────────────────────────
  webhookEvents: defineTable({
    webhookId:    v.id("webhooks"),
    event:        v.string(),
    payload:      v.string(),
    status:       v.string(),
    responseCode: v.optional(v.number()),
    responseBody: v.optional(v.string()),
    attemptedAt:  v.number(),
    errorMessage: v.optional(v.string()),
  })
    .index("by_webhook", ["webhookId"])
    .index("by_event",   ["event"]),

  // ── SITE SETTINGS (single-row config) ───────────────────────────────────────
  siteSettings: defineTable({
    key:            v.string(),
    demoMode:       v.boolean(),
    demoToken:      v.optional(v.string()),
    landingContent: v.optional(v.string()),
  }).index("by_key", ["key"]),

  // ── REPORT SCHEDULES ─────────────────────────────────────────────────────────
  reportSchedules: defineTable({
    userId:         v.string(),
    userEmail:      v.string(),
    recipientEmail: v.string(),
    frequency:      v.string(),
    reportType:     v.string(),
    dayOfWeek:      v.string(),
    createdAt:      v.number(),
  }).index("by_user", ["userId"]),

  // ── ADMIN AUDIT LOG ───────────────────────────────────────────────────────────
  auditLog: defineTable({
    userId:         v.optional(v.string()),
    userName:       v.string(),
    action:         v.string(),
    targetType:     v.optional(v.string()),
    targetId:       v.optional(v.string()),
    details:        v.optional(v.string()),
    severity:       v.string(),
    timestamp:      v.number(),
    organizationId: v.optional(v.id("organizations")),
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_user",      ["userId"])
    .index("by_org",       ["organizationId"]),

  products: defineTable({
    name:           v.string(),
    productNumber:  v.optional(v.string()),
    description:    v.optional(v.string()),
    category:       v.optional(v.string()),
    price:          v.optional(v.number()),
    cost:           v.optional(v.number()),
    taxable:        v.optional(v.boolean()),
    unit:           v.optional(v.string()),
    isActive:       v.optional(v.boolean()),
    notes:          v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),

  services: defineTable({
    name:           v.string(),
    serviceCode:    v.optional(v.string()),
    description:    v.optional(v.string()),
    category:       v.optional(v.string()),
    price:          v.optional(v.number()),
    cost:           v.optional(v.number()),
    taxable:        v.optional(v.boolean()),
    duration:       v.optional(v.number()),
    isActive:       v.optional(v.boolean()),
    notes:          v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  }).index("by_org", ["organizationId"]),
});
