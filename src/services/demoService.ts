import {
  AchievementEntry,
  ActiveOutreachDraft,
  Activity,
  Business,
  ContactCategory,
  KPI,
  MarketingActivity,
  MarketingChannel,
  MarketingInsight,
  MarketingSOP,
  Organization,
  OutreachPreset,
  SalesTarget,
  TeamReview,
  UserProfile
} from '../types';
import { WHATSAPP_TEMPLATES } from '../utils/whatsappTemplates';
import { EMAIL_TEMPLATES } from '../utils/emailTemplates';

export const DEMO_ORG_ID = 'org_demo';
export const DEMO_USER_UID = 'demo_manager_uid';
export const DEMO_CREDENTIALS = {
  email: 'demo@krgone.com',
  password: 'demo123'
};

const DEMO_SESSION_KEY = 'krg_demo_session_active';
const DEMO_SEED_VERSION_KEY = 'krg_demo_seed_version';
const CURRENT_DEMO_SEED_VERSION = 'v4';

export const DEMO_STORAGE_KEYS = {
  org: 'krg_demo_org',
  team: 'krg_demo_team',
  businesses: 'krg_demo_businesses',
  activities: 'krg_demo_activities',
  categories: 'krg_demo_categories',
  kpis: 'krg_demo_kpis',
  targets: 'krg_demo_targets',
  achievements: 'krg_demo_achievements',
  reviews: 'krg_demo_reviews',
  presets: 'krg_demo_outreach_presets',
  activeDraft: 'krg_demo_active_outreach_draft',
  marketingChannels: 'krg_demo_marketing_channels',
  marketingSops: 'krg_demo_marketing_sops',
  marketingActivities: 'krg_demo_marketing_activities',
  marketingInsights: 'krg_demo_marketing_insights'
} as const;

export const DEMO_USER_PROFILE: UserProfile = {
  uid: DEMO_USER_UID,
  email: DEMO_CREDENTIALS.email,
  name: 'Demo Founder (Sandbox)',
  organizationId: DEMO_ORG_ID,
  role: 'Manager',
  active: true,
  approvalStatus: 'approved',
  isDemo: true,
  createdAt: '2026-01-01T09:00:00.000Z'
};

function daysOffsetISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function daysOffsetDate(days: number): string {
  return daysOffsetISO(days).split('T')[0];
}

function currentMonthPeriod(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${month}`;
}

function previousMonthPeriod(): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${month}`;
}

export function isDemoSession(): boolean {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function readDemoStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeDemoStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Failed to write demo localStorage key:', key, e);
  }
}

function buildSeedData() {
  const now = new Date().toISOString();
  const period = currentMonthPeriod();
  const prevPeriod = previousMonthPeriod();

  const org: Organization = {
    id: DEMO_ORG_ID,
    name: 'KRGONE Technologies (Demo Workspace)',
    monthlyTeamTarget: 2500000,
    createdAt: daysOffsetISO(-45)
  };

  // Full multi-role team: 2 Managers, 3 Salespeople, 2 Telecallers
  const team: UserProfile[] = [
    DEMO_USER_PROFILE,
    {
      uid: 'demo_manager_2',
      email: 'vikram.manager@demo.krgone.com',
      name: 'Vikramaditya Joshi (Demo)',
      organizationId: DEMO_ORG_ID,
      role: 'Manager',
      active: true,
      approvalStatus: 'approved',
      isDemo: true,
      createdAt: daysOffsetISO(-40)
    },
    {
      uid: 'demo_sales_1',
      email: 'priya.sales@demo.krgone.com',
      name: 'Priya Nair (Demo)',
      organizationId: DEMO_ORG_ID,
      role: 'Salesperson',
      active: true,
      approvalStatus: 'approved',
      isDemo: true,
      monthlyTarget: 1000000,
      createdAt: daysOffsetISO(-35)
    },
    {
      uid: 'demo_sales_2',
      email: 'rohan.sales@demo.krgone.com',
      name: 'Rohan Kulkarni (Demo)',
      organizationId: DEMO_ORG_ID,
      role: 'Salesperson',
      active: true,
      approvalStatus: 'approved',
      isDemo: true,
      monthlyTarget: 800000,
      createdAt: daysOffsetISO(-30)
    },
    {
      uid: 'demo_sales_3',
      email: 'neha.sales@demo.krgone.com',
      name: 'Neha Deshmukh (Demo)',
      organizationId: DEMO_ORG_ID,
      role: 'Salesperson',
      active: true,
      approvalStatus: 'approved',
      isDemo: true,
      monthlyTarget: 700000,
      createdAt: daysOffsetISO(-25)
    },
    {
      uid: 'demo_telecaller_1',
      email: 'ankit.telecaller@demo.krgone.com',
      name: 'Ankit Verma (Demo)',
      organizationId: DEMO_ORG_ID,
      role: 'Telecaller',
      active: true,
      approvalStatus: 'approved',
      isDemo: true,
      createdAt: daysOffsetISO(-32)
    },
    {
      uid: 'demo_telecaller_2',
      email: 'sneha.telecaller@demo.krgone.com',
      name: 'Sneha Tiwari (Demo)',
      organizationId: DEMO_ORG_ID,
      role: 'Telecaller',
      active: true,
      approvalStatus: 'approved',
      isDemo: true,
      createdAt: daysOffsetISO(-28)
    }
  ];

  // Two-level Category -> Sub-Category Contact Directory Structure
  const categories: ContactCategory[] = [
    {
      id: 'demo_cat_auto',
      organizationId: DEMO_ORG_ID,
      name: 'Automotive',
      subCategories: ['Used Car Dealers', 'New Car Dealerships', 'Commercial Vehicle Dealers', 'Auto Spare Parts'],
      sortOrder: 0,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'demo_cat_health',
      organizationId: DEMO_ORG_ID,
      name: 'Healthcare',
      subCategories: ['Multi-Specialty Hospitals', 'Specialty Clinics', 'Diagnostic Labs', 'Pharma Distributors'],
      sortOrder: 1,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'demo_cat_edu',
      organizationId: DEMO_ORG_ID,
      name: 'Education',
      subCategories: ['Schools', 'Coaching Centers', 'Colleges & Institutes'],
      sortOrder: 2,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'demo_cat_mfg',
      organizationId: DEMO_ORG_ID,
      name: 'Manufacturing',
      subCategories: ['Furniture Manufacturers', 'Industrial Machinery', 'Packaging & Plastics'],
      sortOrder: 3,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'demo_cat_realestate',
      organizationId: DEMO_ORG_ID,
      name: 'Real Estate & Hospitality',
      subCategories: ['Property Developers', 'Boutique Hotels & Resorts'],
      sortOrder: 4,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'demo_cat_general',
      organizationId: DEMO_ORG_ID,
      name: 'General',
      subCategories: ['B2B Services', 'Retail Chains'],
      sortOrder: 5,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    }
  ];

  // 18 rich leads across all pipeline stages, temperatures, health states, follow-up dates & categories
  const businesses: Business[] = [
    {
      id: 'demo_biz_1',
      organizationId: DEMO_ORG_ID,
      companyName: 'Kriyan Cars',
      contactPerson: 'Rajesh Mehta',
      mobile: '9876543210',
      email: 'rajesh@kriyancars.example.com',
      website: 'https://kriyancars.example.com',
      industry: 'Automotive',
      subCategory: 'Used Car Dealers',
      city: 'Jaipur',
      status: 'PROPOSAL',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_1',
      assignedSalespersonName: 'Priya Nair (Demo)',
      nextFollowUpDate: daysOffsetDate(0),
      nextAction: 'Walkthrough Demo on Used Car Website + CRM',
      dealValue: 180000,
      expectedClosureDate: daysOffsetDate(5),
      tags: ['AutoMart Demo', 'High Priority'],
      contactChannels: ['WhatsApp', 'Call', 'Email'],
      lastContactMode: 'WhatsApp',
      lastContactedAt: daysOffsetISO(-1),
      whatsappSentCount: 2,
      emailSentCount: 1,
      callLoggedCount: 2,
      createdAt: daysOffsetISO(-8),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_biz_2',
      organizationId: DEMO_ORG_ID,
      companyName: 'Apex Multi-Specialty Hospital',
      contactPerson: 'Dr. Arvind Sharma',
      mobile: '9829011223',
      email: 'admin@apexhospital.example.com',
      website: 'https://apexhospital.example.com',
      industry: 'Healthcare',
      subCategory: 'Multi-Specialty Hospitals',
      city: 'Ahmedabad',
      status: 'QUALIFIED',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_1',
      assignedSalespersonName: 'Priya Nair (Demo)',
      nextFollowUpDate: daysOffsetDate(0),
      nextAction: 'Send OPD Inquiry & Referral CRM Proposal',
      dealValue: 260000,
      expectedClosureDate: daysOffsetDate(10),
      tags: ['Enterprise Healthcare'],
      contactChannels: ['Call', 'Email'],
      lastContactMode: 'Call',
      lastContactedAt: daysOffsetISO(-2),
      whatsappSentCount: 1,
      emailSentCount: 1,
      callLoggedCount: 2,
      createdAt: daysOffsetISO(-10),
      updatedAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_biz_3',
      organizationId: DEMO_ORG_ID,
      companyName: 'Sunrise Public School',
      contactPerson: 'Meenakshi Gupta',
      mobile: '9811122334',
      email: 'principal@sunriseschool.example.com',
      website: 'https://sunriseschool.example.com',
      industry: 'Education',
      subCategory: 'Schools',
      city: 'Gurugram',
      status: 'CONTACTED',
      temperature: 'WARM',
      leadTemperature: 'WARM',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_2',
      assignedSalespersonName: 'Rohan Kulkarni (Demo)',
      nextFollowUpDate: daysOffsetDate(-2),
      nextAction: 'Overdue: Admissions Inquiry Pipeline Call',
      dealValue: 140000,
      expectedClosureDate: daysOffsetDate(12),
      tags: ['Admissions Peak'],
      contactChannels: ['Email', 'Call'],
      lastContactMode: 'Email',
      lastContactedAt: daysOffsetISO(-4),
      emailSentCount: 2,
      callLoggedCount: 1,
      createdAt: daysOffsetISO(-12),
      updatedAt: daysOffsetISO(-4)
    },
    {
      id: 'demo_biz_4',
      organizationId: DEMO_ORG_ID,
      companyName: 'Royal Oak Furniture Works',
      contactPerson: 'Suresh Jangid',
      mobile: '9928012345',
      email: 'sales@royaloakworks.example.com',
      website: 'https://royaloakworks.example.com',
      industry: 'Manufacturing',
      subCategory: 'Furniture Manufacturers',
      city: 'Jodhpur',
      status: 'PROPOSAL',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      assignedSalespersonId: 'demo_sales_2',
      assignedSalespersonName: 'Rohan Kulkarni (Demo)',
      nextFollowUpDate: daysOffsetDate(0),
      nextAction: 'Discuss B2B Dealer Order Portal Pricing',
      dealValue: 220000,
      expectedClosureDate: daysOffsetDate(6),
      tags: ['B2B Dealer Network'],
      contactChannels: ['WhatsApp', 'Meeting'],
      lastContactMode: 'Meeting',
      lastContactedAt: daysOffsetISO(-1),
      whatsappSentCount: 2,
      callLoggedCount: 1,
      createdAt: daysOffsetISO(-9),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_biz_5',
      organizationId: DEMO_ORG_ID,
      companyName: 'Metro Pre-Owned Wheels',
      contactPerson: '',
      mobile: '9784512300',
      email: '',
      industry: 'Automotive',
      subCategory: 'Used Car Dealers',
      city: 'Pune',
      status: 'NEW',
      temperature: 'WARM',
      leadTemperature: 'WARM',
      nextFollowUpDate: daysOffsetDate(0),
      nextAction: 'Initial WhatsApp Outreach (Number + Org Only)',
      dealValue: 150000,
      tags: ['Phone Only Lead'],
      createdAt: daysOffsetISO(-1),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_biz_6',
      organizationId: DEMO_ORG_ID,
      companyName: 'CarePlus Diagnostics',
      contactPerson: 'Vikram Patel',
      mobile: '9898011122',
      email: 'vikram@carepluslab.example.com',
      website: 'https://carepluslab.example.com',
      industry: 'Healthcare',
      subCategory: 'Diagnostic Labs',
      city: 'Surat',
      status: 'WON',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_1',
      assignedSalespersonName: 'Priya Nair (Demo)',
      dealValue: 250000,
      contactChannels: ['Call', 'Email', 'Meeting'],
      lastContactMode: 'Meeting',
      lastContactedAt: daysOffsetISO(-3),
      emailSentCount: 3,
      callLoggedCount: 4,
      createdAt: daysOffsetISO(-22),
      updatedAt: daysOffsetISO(-3)
    },
    {
      id: 'demo_biz_7',
      organizationId: DEMO_ORG_ID,
      companyName: 'Heritage Auto Hub',
      contactPerson: 'Manoj Agarwal',
      mobile: '9828055441',
      email: 'manoj@heritageautohub.example.com',
      website: 'https://heritageautohub.example.com',
      industry: 'Automotive',
      subCategory: 'Used Car Dealers',
      city: 'Jaipur',
      status: 'WON',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      assignedSalespersonId: 'demo_sales_1',
      assignedSalespersonName: 'Priya Nair (Demo)',
      dealValue: 310000,
      contactChannels: ['WhatsApp', 'Call', 'Meeting'],
      lastContactMode: 'Meeting',
      lastContactedAt: daysOffsetISO(-5),
      whatsappSentCount: 3,
      callLoggedCount: 3,
      createdAt: daysOffsetISO(-24),
      updatedAt: daysOffsetISO(-5)
    },
    {
      id: 'demo_biz_8',
      organizationId: DEMO_ORG_ID,
      companyName: 'Excelerate JEE & NEET Academy',
      contactPerson: 'Prakash Iyer',
      mobile: '9845099887',
      email: 'director@excelerate.example.com',
      website: 'https://excelerate.example.com',
      industry: 'Education',
      subCategory: 'Coaching Centers',
      city: 'Bengaluru',
      status: 'WON',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_2',
      assignedSalespersonName: 'Rohan Kulkarni (Demo)',
      dealValue: 280000,
      contactChannels: ['Email', 'Call', 'Meeting'],
      lastContactMode: 'Email',
      lastContactedAt: daysOffsetISO(-4),
      emailSentCount: 2,
      callLoggedCount: 3,
      createdAt: daysOffsetISO(-20),
      updatedAt: daysOffsetISO(-4)
    },
    {
      id: 'demo_biz_9',
      organizationId: DEMO_ORG_ID,
      companyName: 'Shree Ganesh Motors',
      contactPerson: 'Deepak Saini',
      mobile: '9910033445',
      email: 'deepak@shreeganeshmotors.example.com',
      website: 'https://shreeganeshmotors.example.com',
      industry: 'Automotive',
      subCategory: 'New Car Dealerships',
      city: 'Delhi NCR',
      status: 'QUALIFIED',
      temperature: 'WARM',
      leadTemperature: 'WARM',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      assignedSalespersonId: 'demo_sales_3',
      assignedSalespersonName: 'Neha Deshmukh (Demo)',
      nextFollowUpDate: daysOffsetDate(-3),
      nextAction: 'Overdue: Follow-up on multi-branch pricing',
      dealValue: 195000,
      expectedClosureDate: daysOffsetDate(15),
      contactChannels: ['WhatsApp', 'Call'],
      lastContactMode: 'WhatsApp',
      lastContactedAt: daysOffsetISO(-5),
      whatsappSentCount: 2,
      callLoggedCount: 1,
      createdAt: daysOffsetISO(-11),
      updatedAt: daysOffsetISO(-5)
    },
    {
      id: 'demo_biz_10',
      organizationId: DEMO_ORG_ID,
      companyName: 'Lotus Dental & Implant Studio',
      contactPerson: 'Dr. Kavita Rao',
      mobile: '9820177665',
      email: 'drkavita@lotusdental.example.com',
      website: 'https://lotusdental.example.com',
      industry: 'Healthcare',
      subCategory: 'Specialty Clinics',
      city: 'Mumbai',
      status: 'CONTACTED',
      temperature: 'WARM',
      leadTemperature: 'WARM',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      assignedSalespersonId: 'demo_sales_3',
      assignedSalespersonName: 'Neha Deshmukh (Demo)',
      nextFollowUpDate: daysOffsetDate(2),
      nextAction: 'Schedule 15-min WhatsApp Patient Reminder Demo',
      dealValue: 90000,
      contactChannels: ['WhatsApp', 'Email'],
      lastContactMode: 'Email',
      lastContactedAt: daysOffsetISO(-2),
      whatsappSentCount: 1,
      emailSentCount: 1,
      createdAt: daysOffsetISO(-7),
      updatedAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_biz_11',
      organizationId: DEMO_ORG_ID,
      companyName: 'Bharat Precision Machinery',
      contactPerson: 'Harish Chauhan',
      mobile: '9825044332',
      email: 'harish@bharatprecision.example.com',
      website: 'https://bharatprecision.example.com',
      industry: 'Manufacturing',
      subCategory: 'Industrial Machinery',
      city: 'Rajkot',
      status: 'PROPOSAL',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_2',
      assignedSalespersonName: 'Rohan Kulkarni (Demo)',
      nextFollowUpDate: daysOffsetDate(1),
      nextAction: 'Final commercial sign-off with MD',
      dealValue: 320000,
      expectedClosureDate: daysOffsetDate(4),
      contactChannels: ['Call', 'Email', 'Meeting'],
      lastContactMode: 'Call',
      lastContactedAt: daysOffsetISO(-1),
      emailSentCount: 2,
      callLoggedCount: 3,
      createdAt: daysOffsetISO(-14),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_biz_12',
      organizationId: DEMO_ORG_ID,
      companyName: 'Emerald Crest Developers',
      contactPerson: 'Siddharth Malhotra',
      mobile: '9818099112',
      email: 'siddharth@emeraldcrest.example.com',
      website: 'https://emeraldcrest.example.com',
      industry: 'Real Estate & Hospitality',
      subCategory: 'Property Developers',
      city: 'Noida',
      status: 'WON',
      temperature: 'HOT',
      leadTemperature: 'HOT',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      assignedSalespersonId: 'demo_sales_3',
      assignedSalespersonName: 'Neha Deshmukh (Demo)',
      dealValue: 165000,
      contactChannels: ['Call', 'Meeting'],
      lastContactMode: 'Meeting',
      lastContactedAt: daysOffsetISO(-6),
      callLoggedCount: 3,
      createdAt: daysOffsetISO(-21),
      updatedAt: daysOffsetISO(-6)
    },
    {
      id: 'demo_biz_13',
      organizationId: DEMO_ORG_ID,
      companyName: 'Vidya Mandir Junior College',
      contactPerson: 'Prof. R. K. Tiwari',
      mobile: '9414022331',
      email: 'admissions@vidyamandir.example.com',
      website: 'https://vidyamandir.example.com',
      industry: 'Education',
      subCategory: 'Colleges & Institutes',
      city: 'Udaipur',
      status: 'QUALIFIED',
      temperature: 'WARM',
      leadTemperature: 'WARM',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_1',
      assignedSalespersonName: 'Priya Nair (Demo)',
      nextFollowUpDate: daysOffsetDate(-4),
      nextAction: 'Overdue: Follow-up after demo with Trustees',
      dealValue: 175000,
      contactChannels: ['Call', 'Email'],
      lastContactMode: 'Call',
      lastContactedAt: daysOffsetISO(-16),
      emailSentCount: 1,
      callLoggedCount: 2,
      createdAt: daysOffsetISO(-26),
      updatedAt: daysOffsetISO(-16)
    },
    {
      id: 'demo_biz_14',
      organizationId: DEMO_ORG_ID,
      companyName: 'Classic Timber & Sofas',
      contactPerson: '',
      mobile: '9799011882',
      email: '',
      industry: 'Manufacturing',
      subCategory: 'Furniture Manufacturers',
      city: 'Kishangarh',
      status: 'NEW',
      temperature: 'COLD',
      leadTemperature: 'COLD',
      nextFollowUpDate: daysOffsetDate(3),
      nextAction: 'Assign to telecaller & initiate intro call',
      dealValue: 85000,
      tags: ['Unassigned', 'Phone Only Lead'],
      createdAt: daysOffsetISO(-1),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_biz_15',
      organizationId: DEMO_ORG_ID,
      companyName: 'MedLife Pharma Distributors',
      contactPerson: 'Nitin Bansal',
      mobile: '9826077119',
      email: 'nitin@medlifepharma.example.com',
      website: 'https://medlifepharma.example.com',
      industry: 'Healthcare',
      subCategory: 'Pharma Distributors',
      city: 'Indore',
      status: 'CONTACTED',
      temperature: 'COLD',
      leadTemperature: 'COLD',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      nextFollowUpDate: daysOffsetDate(5),
      nextAction: 'Re-check requirement next week',
      dealValue: 110000,
      contactChannels: ['Call'],
      lastContactMode: 'Call',
      lastContactedAt: daysOffsetISO(-18),
      callLoggedCount: 1,
      createdAt: daysOffsetISO(-25),
      updatedAt: daysOffsetISO(-18)
    },
    {
      id: 'demo_biz_16',
      organizationId: DEMO_ORG_ID,
      companyName: 'Jaipur Royal Palace Resort',
      contactPerson: 'Devendra Singh',
      mobile: '9829066554',
      email: 'gm@jaipurpalaceresort.example.com',
      website: 'https://jaipurpalaceresort.example.com',
      industry: 'Real Estate & Hospitality',
      subCategory: 'Boutique Hotels & Resorts',
      city: 'Jaipur',
      status: 'LOST',
      temperature: 'COLD',
      leadTemperature: 'COLD',
      assignedTelecallerId: 'demo_telecaller_1',
      assignedTelecallerName: 'Ankit Verma (Demo)',
      assignedSalespersonId: 'demo_sales_3',
      assignedSalespersonName: 'Neha Deshmukh (Demo)',
      dealValue: 130000,
      nextAction: 'Budget deferred until next quarter',
      contactChannels: ['Email', 'Call'],
      lastContactMode: 'Email',
      lastContactedAt: daysOffsetISO(-12),
      emailSentCount: 2,
      callLoggedCount: 1,
      createdAt: daysOffsetISO(-29),
      updatedAt: daysOffsetISO(-12)
    },
    {
      id: 'demo_biz_17',
      organizationId: DEMO_ORG_ID,
      companyName: 'Starline Auto Spares',
      contactPerson: 'Gaurav Sethi',
      mobile: '9811455220',
      email: 'gaurav@starlinespares.example.com',
      website: 'https://starlinespares.example.com',
      industry: 'Automotive',
      subCategory: 'Auto Spare Parts',
      city: 'Ludhiana',
      status: 'NEW',
      temperature: 'WARM',
      leadTemperature: 'WARM',
      assignedTelecallerId: 'demo_telecaller_2',
      assignedTelecallerName: 'Sneha Tiwari (Demo)',
      nextFollowUpDate: daysOffsetDate(1),
      nextAction: 'Send B2B Spare Parts Dealer CRM Note',
      dealValue: 125000,
      createdAt: daysOffsetISO(-2),
      updatedAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_biz_18',
      organizationId: DEMO_ORG_ID,
      companyName: 'PrimePack Containers Pvt Ltd',
      contactPerson: 'Alok Chatterjee',
      mobile: '9830012398',
      email: 'alok@primepack.example.com',
      website: 'https://primepack.example.com',
      industry: 'Manufacturing',
      subCategory: 'Packaging & Plastics',
      city: 'Kolkata',
      status: 'LOST',
      temperature: 'COLD',
      leadTemperature: 'COLD',
      assignedSalespersonId: 'demo_sales_2',
      assignedSalespersonName: 'Rohan Kulkarni (Demo)',
      dealValue: 160000,
      nextAction: 'Chose in-house spreadsheet setup',
      contactChannels: ['Call'],
      lastContactMode: 'Call',
      lastContactedAt: daysOffsetISO(-14),
      callLoggedCount: 2,
      createdAt: daysOffsetISO(-30),
      updatedAt: daysOffsetISO(-14)
    }
  ];

  // Rich Activities across Calls, WhatsApp, Email, Meeting & multiple team members
  const activities: Activity[] = [
    {
      id: 'demo_act_1',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_1',
      businessName: 'Kriyan Cars',
      userId: 'demo_sales_1',
      userName: 'Priya Nair (Demo)',
      type: 'WhatsApp',
      channel: 'WhatsApp',
      outcome: 'Demo Requested',
      notes: 'Shared AutoMart live demo link; Rajesh liked buyer-seller inquiry tracking.',
      followUpDate: daysOffsetDate(0),
      nextAction: 'Walkthrough Demo on Used Car Website + CRM',
      activityDate: daysOffsetDate(-1),
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_act_2',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_2',
      businessName: 'Apex Multi-Specialty Hospital',
      userId: 'demo_telecaller_1',
      userName: 'Ankit Verma (Demo)',
      type: 'Call',
      channel: 'Call',
      outcome: 'Interested',
      notes: 'Spoke with Dr. Arvind; requested OPD inquiry & referral tracking proposal.',
      followUpDate: daysOffsetDate(0),
      nextAction: 'Send OPD Inquiry & Referral CRM Proposal',
      activityDate: daysOffsetDate(-2),
      createdAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_act_3',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_3',
      businessName: 'Sunrise Public School',
      userId: 'demo_telecaller_1',
      userName: 'Ankit Verma (Demo)',
      type: 'Email',
      channel: 'Email',
      outcome: 'Replied',
      notes: 'Sent admissions inquiry pipeline deck via Hostinger SMTP.',
      followUpDate: daysOffsetDate(-2),
      nextAction: 'Overdue: Admissions Inquiry Pipeline Call',
      activityDate: daysOffsetDate(-4),
      createdAt: daysOffsetISO(-4)
    },
    {
      id: 'demo_act_4',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_4',
      businessName: 'Royal Oak Furniture Works',
      userId: 'demo_sales_2',
      userName: 'Rohan Kulkarni (Demo)',
      type: 'Meeting',
      channel: 'Meeting',
      outcome: 'Quotation Sent',
      notes: 'Online Zoom walkthrough completed with Suresh; positive response on dealer order matrix.',
      followUpDate: daysOffsetDate(0),
      nextAction: 'Discuss B2B Dealer Order Portal Pricing',
      activityDate: daysOffsetDate(-1),
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_act_5',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_6',
      businessName: 'CarePlus Diagnostics',
      userId: 'demo_sales_1',
      userName: 'Priya Nair (Demo)',
      type: 'Meeting',
      channel: 'Meeting',
      outcome: 'Deal Won',
      notes: 'Annual PMS + CRM subscription closed at ₹2,50,000.',
      activityDate: daysOffsetDate(-3),
      createdAt: daysOffsetISO(-3)
    },
    {
      id: 'demo_act_6',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_7',
      businessName: 'Heritage Auto Hub',
      userId: 'demo_sales_1',
      userName: 'Priya Nair (Demo)',
      type: 'WhatsApp',
      channel: 'WhatsApp',
      outcome: 'Deal Won',
      notes: 'Confirmed Used Car Website + CRM rollout for 2 showroom branches.',
      activityDate: daysOffsetDate(-5),
      createdAt: daysOffsetISO(-5)
    },
    {
      id: 'demo_act_7',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_8',
      businessName: 'Excelerate JEE & NEET Academy',
      userId: 'demo_sales_2',
      userName: 'Rohan Kulkarni (Demo)',
      type: 'Email',
      channel: 'Email',
      outcome: 'Deal Won',
      notes: 'Signed agreement for admissions counselor lead tracking.',
      activityDate: daysOffsetDate(-4),
      createdAt: daysOffsetISO(-4)
    },
    {
      id: 'demo_act_8',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_9',
      businessName: 'Shree Ganesh Motors',
      userId: 'demo_telecaller_2',
      userName: 'Sneha Tiwari (Demo)',
      type: 'WhatsApp',
      channel: 'WhatsApp',
      outcome: 'Interested',
      notes: 'Sent multi-branch dealer brochure on WhatsApp.',
      followUpDate: daysOffsetDate(-3),
      nextAction: 'Overdue: Follow-up on multi-branch pricing',
      activityDate: daysOffsetDate(-5),
      createdAt: daysOffsetISO(-5)
    },
    {
      id: 'demo_act_9',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_10',
      businessName: 'Lotus Dental & Implant Studio',
      userId: 'demo_sales_3',
      userName: 'Neha Deshmukh (Demo)',
      type: 'Email',
      channel: 'Email',
      outcome: 'Interested',
      notes: 'Emailed dental clinic appointment & inquiry tracker workflow.',
      followUpDate: daysOffsetDate(2),
      nextAction: 'Schedule 15-min WhatsApp Patient Reminder Demo',
      activityDate: daysOffsetDate(-2),
      createdAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_act_10',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_11',
      businessName: 'Bharat Precision Machinery',
      userId: 'demo_sales_2',
      userName: 'Rohan Kulkarni (Demo)',
      type: 'Call',
      channel: 'Call',
      outcome: 'Quotation Sent',
      notes: 'MD reviewed revised annual license quote; final sign-off expected tomorrow.',
      followUpDate: daysOffsetDate(1),
      nextAction: 'Final commercial sign-off with MD',
      activityDate: daysOffsetDate(0),
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'demo_act_11',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_12',
      businessName: 'Emerald Crest Developers',
      userId: 'demo_sales_3',
      userName: 'Neha Deshmukh (Demo)',
      type: 'Meeting',
      channel: 'Meeting',
      outcome: 'Deal Won',
      notes: 'Closed real-estate site visit & follow-up package.',
      activityDate: daysOffsetDate(-6),
      createdAt: daysOffsetISO(-6)
    },
    {
      id: 'demo_act_12',
      organizationId: DEMO_ORG_ID,
      businessId: 'demo_biz_17',
      businessName: 'Starline Auto Spares',
      userId: 'demo_telecaller_2',
      userName: 'Sneha Tiwari (Demo)',
      type: 'Call',
      channel: 'Call',
      outcome: 'Callback Requested',
      notes: 'Asked to share brochure on WhatsApp and call back tomorrow afternoon.',
      followUpDate: daysOffsetDate(1),
      nextAction: 'Send B2B Spare Parts Dealer CRM Note',
      activityDate: daysOffsetDate(0),
      createdAt: daysOffsetISO(0)
    }
  ];

  // Sales Performance KPIs
  const kpis: KPI[] = [
    {
      id: 'demo_kpi_rev',
      organizationId: DEMO_ORG_ID,
      name: 'Sales Revenue',
      unit: 'Currency',
      kpiType: 'system',
      active: true,
      createdAt: daysOffsetISO(-45)
    },
    {
      id: 'demo_kpi_clients',
      organizationId: DEMO_ORG_ID,
      name: 'New Client Onboarding',
      unit: 'Number',
      kpiType: 'system',
      active: true,
      createdAt: daysOffsetISO(-45)
    },
    {
      id: 'demo_kpi_meetings',
      organizationId: DEMO_ORG_ID,
      name: 'Client Meetings & Demos',
      unit: 'Number',
      kpiType: 'system',
      active: true,
      createdAt: daysOffsetISO(-45)
    },
    {
      id: 'demo_kpi_conversion',
      organizationId: DEMO_ORG_ID,
      name: 'Follow-Up Conversion Rate',
      unit: 'Percentage',
      kpiType: 'custom',
      active: true,
      createdAt: daysOffsetISO(-45)
    }
  ];

  // Targets across ALL 3 salespeople & ALL 4 KPIs (current month + previous month)
  const targets: SalesTarget[] = [
    // Current Month — Priya Nair (Senior Salesperson)
    {
      id: `demo_target_sales1_rev_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      period,
      targetValue: 1000000,
      managerComment: 'Automotive & multi-specialty hospital focus',
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales1_clients_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_clients',
      kpiName: 'New Client Onboarding',
      period,
      targetValue: 5,
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales1_meetings_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_meetings',
      kpiName: 'Client Meetings & Demos',
      period,
      targetValue: 18,
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales1_conv_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_conversion',
      kpiName: 'Follow-Up Conversion Rate',
      period,
      targetValue: 30,
      createdAt: daysOffsetISO(-20)
    },

    // Current Month — Rohan Kulkarni
    {
      id: `demo_target_sales2_rev_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      period,
      targetValue: 800000,
      managerComment: 'Education & manufacturing B2B accounts',
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales2_clients_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_clients',
      kpiName: 'New Client Onboarding',
      period,
      targetValue: 4,
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales2_meetings_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_meetings',
      kpiName: 'Client Meetings & Demos',
      period,
      targetValue: 15,
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales2_conv_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_conversion',
      kpiName: 'Follow-Up Conversion Rate',
      period,
      targetValue: 25,
      createdAt: daysOffsetISO(-20)
    },

    // Current Month — Neha Deshmukh
    {
      id: `demo_target_sales3_rev_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      period,
      targetValue: 700000,
      managerComment: 'Increase weekly product demos',
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales3_clients_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_clients',
      kpiName: 'New Client Onboarding',
      period,
      targetValue: 4,
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales3_meetings_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_meetings',
      kpiName: 'Client Meetings & Demos',
      period,
      targetValue: 15,
      createdAt: daysOffsetISO(-20)
    },
    {
      id: `demo_target_sales3_conv_${period}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_conversion',
      kpiName: 'Follow-Up Conversion Rate',
      period,
      targetValue: 25,
      createdAt: daysOffsetISO(-20)
    },

    // Previous Month baselines for trend comparisons
    {
      id: `demo_target_sales1_rev_${prevPeriod}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      period: prevPeriod,
      targetValue: 900000,
      createdAt: daysOffsetISO(-40)
    },
    {
      id: `demo_target_sales2_rev_${prevPeriod}`,
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      period: prevPeriod,
      targetValue: 750000,
      createdAt: daysOffsetISO(-40)
    }
  ];

  // Note: SalesPerformance auto-credits WON business dealValue + count, and adds manual logs on top.
  // Keep manual entries realistic so combined totals show clear pacing across Today / Week / Month!
  const achievements: AchievementEntry[] = [
    {
      id: 'demo_ach_1',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      value: 320000,
      date: daysOffsetDate(-2),
      customerClient: 'Regional Retainer & Add-ons',
      product: 'KRG ONE PMS + Website Suite',
      supportingReference: 'INV-2026-104',
      notes: 'Annual renewal & multi-user seat expansion',
      createdAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_ach_2',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_clients',
      kpiName: 'New Client Onboarding',
      value: 2,
      date: daysOffsetDate(0),
      customerClient: 'CarePlus & Heritage Auto',
      product: 'KRG ONE PMS',
      notes: 'Kickoff onboarding completed today',
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'demo_ach_3',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_meetings',
      kpiName: 'Client Meetings & Demos',
      value: 12,
      date: daysOffsetDate(-1),
      customerClient: 'Auto & Hospital Prospects',
      notes: '12 live walkthrough demos delivered this month',
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_ach_4',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_conversion',
      kpiName: 'Follow-Up Conversion Rate',
      value: 28,
      date: daysOffsetDate(0),
      notes: '28% proposal-to-won closure rate',
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'demo_ach_5',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      value: 210000,
      date: daysOffsetDate(0),
      customerClient: 'Bharat Precision Deposit',
      product: 'B2B Portal + CRM',
      supportingReference: 'INV-2026-109',
      notes: 'Advance milestone received today',
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'demo_ach_6',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_clients',
      kpiName: 'New Client Onboarding',
      value: 1,
      date: daysOffsetDate(-4),
      customerClient: 'Excelerate Academy',
      notes: 'Counselor training complete',
      createdAt: daysOffsetISO(-4)
    },
    {
      id: 'demo_ach_7',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_meetings',
      kpiName: 'Client Meetings & Demos',
      value: 7,
      date: daysOffsetDate(-1),
      notes: '7 product demos conducted',
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_ach_8',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_conversion',
      kpiName: 'Follow-Up Conversion Rate',
      value: 21,
      date: daysOffsetDate(-1),
      notes: '21% demo-to-close ratio',
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_ach_9',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      value: 115000,
      date: daysOffsetDate(-3),
      customerClient: 'Specialty Clinic Package',
      product: 'Lead CRM Starter',
      supportingReference: 'INV-2026-112',
      notes: 'Half-yearly setup fee',
      createdAt: daysOffsetISO(-3)
    },
    {
      id: 'demo_ach_10',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_meetings',
      kpiName: 'Client Meetings & Demos',
      value: 5,
      date: daysOffsetDate(-2),
      notes: '5 clinics & dealer demos completed',
      createdAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_ach_11',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_conversion',
      kpiName: 'Follow-Up Conversion Rate',
      value: 16,
      date: daysOffsetDate(-2),
      notes: 'Needs faster 48-hr follow-up turnaround',
      createdAt: daysOffsetISO(-2)
    }
  ];

  // Manager Reviews across On Track, Needs Attention, Below Target, and Closed
  const reviews: TeamReview[] = [
    {
      id: 'demo_rev_1',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_1',
      salespersonName: 'Priya Nair (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      target: 1000000,
      achievement: 880000,
      gap: 120000,
      completionPercentage: 88,
      status: 'ON TRACK',
      reason: 'Strong closure velocity in Used Car Dealer & Healthcare segments',
      managerComment: 'Excellent consistency; close Kriyan Cars to cross 100% target',
      actionPlan: 'Complete final walkthrough with Kriyan Cars & Apex Hospital',
      reviewDate: daysOffsetDate(-1),
      nextReviewDate: daysOffsetDate(6),
      reviewStatus: 'Monitoring',
      priority: 'Normal',
      supportRequired: 'Founder join-in for Apex Hospital commercial call',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(-1),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_rev_2',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      target: 800000,
      achievement: 490000,
      gap: 310000,
      completionPercentage: 61,
      status: 'NEEDS ATTENTION',
      reason: 'Royal Oak & Bharat Precision proposals awaiting final MD sign-off',
      managerComment: 'Prioritize proposal follow-ups over new cold outreach this week',
      actionPlan: 'Daily call check-in on ₹5.4L active proposal pipeline',
      reviewDate: daysOffsetDate(-2),
      nextReviewDate: daysOffsetDate(4),
      reviewStatus: 'Open',
      priority: 'Medium',
      supportRequired: 'Share 2 manufacturing case studies before MD meeting',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(-2),
      updatedAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_rev_3',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_3',
      salespersonName: 'Neha Deshmukh (Demo)',
      kpiId: 'demo_kpi_rev',
      kpiName: 'Sales Revenue',
      target: 700000,
      achievement: 280000,
      gap: 420000,
      completionPercentage: 40,
      status: 'BELOW TARGET',
      reason: 'Low weekly demo count (5 vs 15 target) and overdue callbacks',
      managerComment: 'Clear all overdue follow-ups and book at least 4 demos this week',
      actionPlan: 'Pair with Ankit Verma for daily 15-min morning call coaching',
      reviewDate: daysOffsetDate(-1),
      nextReviewDate: daysOffsetDate(3),
      reviewStatus: 'Open',
      priority: 'High',
      supportRequired: 'Manager shadowing on next 2 discovery calls',
      createdBy: 'demo_manager_2',
      createdAt: daysOffsetISO(-1),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_rev_4',
      organizationId: DEMO_ORG_ID,
      salespersonUid: 'demo_sales_2',
      salespersonName: 'Rohan Kulkarni (Demo)',
      kpiId: 'demo_kpi_clients',
      kpiName: 'New Client Onboarding',
      target: 4,
      achievement: 4,
      gap: 0,
      completionPercentage: 100,
      status: 'ON TRACK',
      reason: 'Previous cycle onboarding milestone achieved on schedule',
      managerComment: 'Great handoff documentation with implementation team',
      actionPlan: 'Replicate kickoff checklist for current month closures',
      reviewDate: daysOffsetDate(-12),
      nextReviewDate: daysOffsetDate(15),
      reviewStatus: 'Improved',
      priority: 'Low',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(-12),
      updatedAt: daysOffsetISO(-12)
    }
  ];

  // Marketing OS Channels, SOPs, Activities (with JSON funnel results), & Insights
  const marketingChannels: MarketingChannel[] = [
    {
      id: 'demo_mch_1',
      organizationId: DEMO_ORG_ID,
      name: 'WhatsApp Category Campaigns',
      category: 'WhatsApp',
      purpose: 'Direct multi-industry product demos (Auto, Hospitals, Schools)',
      active: true,
      createdAt: daysOffsetISO(-25),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_mch_2',
      organizationId: DEMO_ORG_ID,
      name: 'Personal LinkedIn Outreach',
      category: 'LinkedIn',
      purpose: 'Founder authority posts & B2B decision-maker DMs',
      active: true,
      createdAt: daysOffsetISO(-25),
      updatedAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_mch_3',
      organizationId: DEMO_ORG_ID,
      name: 'Direct Telecalling & Demos',
      category: 'Cold Calling',
      purpose: 'Outbound qualification calls from Contact Directory',
      active: true,
      createdAt: daysOffsetISO(-22),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_mch_4',
      organizationId: DEMO_ORG_ID,
      name: 'Hostinger Business Email',
      category: 'Email',
      purpose: 'Formal proposals & clinic/school introduction sequences',
      active: true,
      createdAt: daysOffsetISO(-20),
      updatedAt: daysOffsetISO(-3)
    }
  ];

  const marketingSops: MarketingSOP[] = [
    {
      id: 'demo_msop_1',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_1',
      activity: 'Send 15 category-specific WhatsApp pitches',
      frequency: 'Daily',
      target: 15,
      active: true,
      createdAt: daysOffsetISO(-20),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_msop_2',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_2',
      activity: 'Publish 3 founder case studies + 20 DMs',
      frequency: 'Weekly',
      target: 23,
      active: true,
      createdAt: daysOffsetISO(-20),
      updatedAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_msop_3',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_3',
      activity: 'Complete 25 outbound qualification calls',
      frequency: 'Daily',
      target: 25,
      active: true,
      createdAt: daysOffsetISO(-20),
      updatedAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_msop_4',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_4',
      activity: 'Dispatch 10 Hostinger email proposal decks',
      frequency: 'Weekly',
      target: 10,
      active: true,
      createdAt: daysOffsetISO(-20),
      updatedAt: daysOffsetISO(-3)
    }
  ];

  const marketingActivities: MarketingActivity[] = [
    {
      id: 'demo_mact_1',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_1',
      sopId: 'demo_msop_1',
      date: daysOffsetDate(0),
      activity: 'Used Car Dealer WhatsApp outreach batch',
      target: 15,
      actual: 15,
      result: JSON.stringify({ leads: 6, qualified: 3, won: 1 }),
      note: 'Used formatted AutoMart demo message with bold highlights',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'demo_mact_2',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_1',
      sopId: 'demo_msop_1',
      date: daysOffsetDate(-2),
      activity: 'Furniture Manufacturer B2B outreach',
      target: 15,
      actual: 13,
      result: JSON.stringify({ leads: 5, qualified: 2, won: 1 }),
      note: 'High response from Jodhpur & Kishangarh dealers',
      createdBy: 'demo_telecaller_2',
      createdAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_mact_3',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_2',
      sopId: 'demo_msop_2',
      date: daysOffsetDate(-1),
      activity: 'Hospital & Clinic Founder LinkedIn campaign',
      target: 23,
      actual: 20,
      result: JSON.stringify({ leads: 4, qualified: 2, won: 1 }),
      note: 'Shared CarePlus Diagnostics efficiency result',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_mact_4',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_3',
      sopId: 'demo_msop_3',
      date: daysOffsetDate(0),
      activity: 'Morning directory cold calling sprint',
      target: 25,
      actual: 22,
      result: JSON.stringify({ leads: 7, qualified: 3, won: 1 }),
      note: 'Booked 2 demos for Priya & Rohan',
      createdBy: 'demo_telecaller_1',
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'demo_mact_5',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_4',
      sopId: 'demo_msop_4',
      date: daysOffsetDate(-3),
      activity: 'School & College admission CRM email deck',
      target: 10,
      actual: 9,
      result: JSON.stringify({ leads: 3, qualified: 1, won: 0 }),
      note: 'Sent via Hostinger SMTP; 3 principals replied',
      createdBy: 'demo_sales_2',
      createdAt: daysOffsetISO(-3)
    }
  ];

  const marketingInsights: MarketingInsight[] = [
    {
      id: 'demo_mins_1',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_1',
      period,
      date: daysOffsetDate(-1),
      targetDate: daysOffsetDate(7),
      manager: 'Demo Founder (Sandbox)',
      decision: 'Continue',
      reason: 'WhatsApp category outreach is generating the highest demo conversion when paired with live links.',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(-1)
    },
    {
      id: 'demo_mins_2',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_3',
      period,
      date: daysOffsetDate(-2),
      targetDate: daysOffsetDate(10),
      manager: 'Vikramaditya Joshi (Demo)',
      decision: 'Continue',
      reason: 'Cold calling after sending a WhatsApp intro doubles pickup rates across dealership owners.',
      createdBy: 'demo_manager_2',
      createdAt: daysOffsetISO(-2)
    },
    {
      id: 'demo_mins_3',
      organizationId: DEMO_ORG_ID,
      channelId: 'demo_mch_4',
      period,
      date: daysOffsetDate(-3),
      targetDate: daysOffsetDate(14),
      manager: 'Demo Founder (Sandbox)',
      decision: 'Modify',
      reason: 'Pair Hostinger emails with a 48-hour follow-up call reminder for school principals.',
      createdBy: DEMO_USER_UID,
      createdAt: daysOffsetISO(-3)
    }
  ];

  // Saved Custom Outreach Presets ready to pick in Contact Directory
  const presets: OutreachPreset[] = [
    {
      id: 'demo_preset_used_cars',
      organizationId: DEMO_ORG_ID,
      name: 'Used Car Dealer — AutoMart Demo Pitch',
      category: 'Used Car Dealers',
      whatsappTemplate: `*Hi Sir*,

We help pre-owned car dealerships strengthen their online presence, build customer trust, generate more buyer enquiries and drive sales growth through a *Professional Used Car Website + Integrated CRM Solution.*

Our solution helps you:
➤ Showcase your available car inventory online with photos, specifications and pricing.
➤ Generate buyer enquiries directly through your website.
➤ Manage buyer and seller leads in one place.
➤ Track customer follow-ups with automated reminders.
➤ Monitor vehicle stock, enquiries and deal status through a centralized dashboard.

We have developed a live demo to demonstrate how this solution works for used-car dealerships.

*Explore Demo Website:* https://automart.krgone.com/

Would you be interested in a quick 10-minute walkthrough to explore how this solution can benefit *{CompanyName}*?

Regards,
*Gajendra Sharma*
*KRGONE Technologies*
www.krgone.com | 7300300330`,
      emailSubject: 'Used Car Website + Integrated CRM Walkthrough for {CompanyName}',
      emailBody: `Dear Sir,

We help pre-owned car dealerships showcase inventory online, capture buyer & seller inquiries, and track team follow-ups in one centralized CRM dashboard.

Explore Live Demo: https://automart.krgone.com/

Would you be available for a brief 10-minute walkthrough for {CompanyName}?

Regards,
Gajendra Sharma
KRGONE Technologies
www.krgone.com | 7300300330`,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'demo_preset_hospitals',
      organizationId: DEMO_ORG_ID,
      name: 'Hospitals & Clinics — Patient Inquiry CRM',
      category: 'Hospitals',
      whatsappTemplate: `*Hi Sir*,

We help hospitals and multi-specialty clinics organize *OPD Inquiries, Doctor Referrals & Patient Follow-Ups* inside one easy-to-use CRM dashboard.

Our solution helps *{CompanyName}*:
➤ Capture every patient & referral call without losing leads
➤ Assign follow-ups cleanly to front-desk & coordination staff
➤ Track daily inquiries and department conversions in real time

Would you like a quick 10-minute demo for *{CompanyName}*?

Regards,
*Gajendra Sharma*
*KRGONE Technologies*
www.krgone.com | 7300300330`,
      emailSubject: 'Patient Inquiry & Referral CRM for {CompanyName}',
      emailBody: `Dear Sir,

I wanted to introduce KRG ONE PMS — designed to help hospitals and clinics organize patient inquiries, referral tracking, and daily follow-ups with complete visibility for management.

I would be glad to share a quick 10-minute walkthrough for {CompanyName}.

Regards,
Gajendra Sharma
KRGONE Technologies
www.krgone.com | 7300300330`,
      createdBy: DEMO_USER_UID,
      createdAt: now,
      updatedAt: now
    }
  ];

  const activeDraft: ActiveOutreachDraft = {
    id: `${DEMO_ORG_ID}_${DEMO_USER_UID}`,
    organizationId: DEMO_ORG_ID,
    userId: DEMO_USER_UID,
    presetName: 'Default KRGONE Templates',
    useCustomWhatsapp: false,
    whatsappDraft: WHATSAPP_TEMPLATES.cold.template,
    useCustomEmail: false,
    emailSubjectDraft: EMAIL_TEMPLATES.cold.defaultSubject,
    emailBodyDraft: EMAIL_TEMPLATES.cold.template,
    updatedAt: now
  };

  return {
    org,
    team,
    categories,
    businesses,
    activities,
    kpis,
    targets,
    achievements,
    reviews,
    marketingChannels,
    marketingSops,
    marketingActivities,
    marketingInsights,
    presets,
    activeDraft
  };
}

export const demoService = {
  isDemoSession,

  ensureSeeded(forceReset = false): void {
    const alreadySeeded = localStorage.getItem(DEMO_STORAGE_KEYS.businesses);
    const seedVersion = localStorage.getItem(DEMO_SEED_VERSION_KEY);
    if (!forceReset && alreadySeeded && seedVersion === CURRENT_DEMO_SEED_VERSION) return;

    const seed = buildSeedData();
    writeDemoStore(DEMO_STORAGE_KEYS.org, seed.org);
    writeDemoStore(DEMO_STORAGE_KEYS.team, seed.team);
    writeDemoStore(DEMO_STORAGE_KEYS.categories, seed.categories);
    writeDemoStore(DEMO_STORAGE_KEYS.businesses, seed.businesses);
    writeDemoStore(DEMO_STORAGE_KEYS.activities, seed.activities);
    writeDemoStore(DEMO_STORAGE_KEYS.kpis, seed.kpis);
    writeDemoStore(DEMO_STORAGE_KEYS.targets, seed.targets);
    writeDemoStore(DEMO_STORAGE_KEYS.achievements, seed.achievements);
    writeDemoStore(DEMO_STORAGE_KEYS.reviews, seed.reviews);
    writeDemoStore(DEMO_STORAGE_KEYS.marketingChannels, seed.marketingChannels);
    writeDemoStore(DEMO_STORAGE_KEYS.marketingSops, seed.marketingSops);
    writeDemoStore(DEMO_STORAGE_KEYS.marketingActivities, seed.marketingActivities);
    writeDemoStore(DEMO_STORAGE_KEYS.marketingInsights, seed.marketingInsights);
    writeDemoStore(DEMO_STORAGE_KEYS.presets, seed.presets);
    writeDemoStore(DEMO_STORAGE_KEYS.activeDraft, seed.activeDraft);
    localStorage.setItem(DEMO_SEED_VERSION_KEY, CURRENT_DEMO_SEED_VERSION);
  },

  startDemoSession(): UserProfile {
    this.ensureSeeded(false);
    localStorage.setItem(DEMO_SESSION_KEY, 'true');
    return { ...DEMO_USER_PROFILE };
  },

  resetDemoData(): UserProfile {
    this.ensureSeeded(true);
    localStorage.setItem(DEMO_SESSION_KEY, 'true');
    return { ...DEMO_USER_PROFILE };
  },

  exitDemoSession(): void {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // ignore
    }
  }
};
