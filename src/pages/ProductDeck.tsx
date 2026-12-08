import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileSpreadsheet,
  FolderTree,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Play,
  Presentation,
  Printer,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users
} from 'lucide-react';
import { UserProfile } from '../types';

interface ProductDeckProps {
  user: UserProfile | null;
}

type DeckTab = 'slides' | 'workflows' | 'use-cases' | 'product-note';

interface SlideItem {
  id: string;
  number: string;
  engine: 'Overview' | 'Lead Management CRM' | 'Sales Performance' | 'Security & Access';
  title: string;
  subtitle: string;
  problem: string;
  functions: string[];
  exampleTitle: string;
  exampleStory: string;
  exampleMetrics: { label: string; value: string }[];
  livePath: string;
  liveLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRESENTATION_SLIDES: SlideItem[] = [
  {
    id: 'overview',
    number: '01',
    engine: 'Overview',
    title: 'One Connected System for Leads & Sales Targets',
    subtitle: 'Replace scattered spreadsheets and manual WhatsApp chasing with clear daily execution.',
    problem:
      'Founders and sales managers often keep contacts in Excel, follow-ups in personal WhatsApp chats, and monthly targets in separate sheets—making it hard to see who is following up and whether targets are on track.',
    functions: [
      'Two connected workspaces: Lead Management CRM for daily outreach and Sales Performance Management for targets and reviews.',
      '1-click Workspace Switcher in the sidebar moves seamlessly between pipeline execution and revenue scorecards.',
      'Role-based views tailored for Founders/Managers, Salespeople, and Telecallers.'
    ],
    exampleTitle: 'Example: Founder Morning Check-In (2 Minutes)',
    exampleStory:
      'Instead of calling 4 salespeople for updates, a business owner opens the Dashboard at 9:30 AM, sees 14 follow-ups due today, checks 2 overdue proposals, and switches to Sales Performance to verify the team is at 68% of the monthly ₹15,00,000 target.',
    exampleMetrics: [
      { label: 'Workspaces', value: '2 Connected' },
      { label: 'Core Modules', value: '12 Screens' },
      { label: 'Setup Time', value: '< 10 Mins' }
    ],
    livePath: '/dashboard',
    liveLabel: 'Open Live Dashboard',
    icon: LayoutDashboard
  },
  {
    id: 'capture-import',
    number: '02',
    engine: 'Lead Management CRM',
    title: 'Bulk Import & Lead Data Master',
    subtitle: 'Bring hundreds of raw business numbers into a clean, searchable master list.',
    problem:
      'When teams collect leads from trade directories, IndiaMART, Justdial, or exhibitions, records stay stuck in raw CSV files without ownership or follow-up tracking.',
    functions: [
      'Bulk Import lets you upload CSV/Excel files or paste structured rows to create dozens of leads in seconds.',
      'Lead Data Master provides a clean, spreadsheet-style master table with fast search, health tags, and bulk owner assignment.',
      'Stores Business Name, Contact Person, Phone, Email, Category, Sub-Category, Source, Deal Value, and Assigned Staff.'
    ],
    exampleTitle: 'Example: Importing 150 Regional Prospects',
    exampleStory:
      'A sales coordinator exports 150 dealer contacts into CSV, uploads them via Bulk Import, assigns 75 leads each to two telecallers in Lead Data Master, and the calling team begins outreach immediately without manual typing.',
    exampleMetrics: [
      { label: 'Import Mode', value: 'CSV / Excel' },
      { label: 'Views', value: 'Kanban + Master' },
      { label: 'Assignment', value: '1-Click Bulk' }
    ],
    livePath: '/bulk-import',
    liveLabel: 'Open Bulk Import',
    icon: FileSpreadsheet
  },
  {
    id: 'directory',
    number: '03',
    engine: 'Lead Management CRM',
    title: 'Two-Level Contact Directory (Category → Sub-Category)',
    subtitle: 'Organize every client segment cleanly with editable categories.',
    problem:
      'Calling hospitals, schools, and used-car dealers from one mixed list confuses callers and mixes up sales pitches.',
    functions: [
      'Two-level structure: Category (e.g., Automotive, Healthcare, Education, Manufacturing) and editable Sub-Categories.',
      'Add, rename, or remove categories and sub-categories anytime from the Category Manager modal.',
      'Filter instantly by Category, Sub-Category, Lead Health (Healthy / Needs Attention / At Risk), Temperature (Hot/Warm/Cold), or Overdue status.'
    ],
    exampleTitle: 'Example: Multi-Industry Agency Outreach',
    exampleStory:
      'A consulting firm maintains 4 main categories: Automotive → Used Car Dealers, Healthcare → Multi-Specialty Hospitals, Education → CBSE Schools, and Manufacturing → Furniture Makers. Callers pick one sub-category and work through a focused list.',
    exampleMetrics: [
      { label: 'Hierarchy', value: '2 Levels' },
      { label: 'Editable', value: '100% Custom' },
      { label: 'Health Check', value: 'Auto-Scored' }
    ],
    livePath: '/contact-directory',
    liveLabel: 'Open Contact Directory',
    icon: FolderTree
  },
  {
    id: 'outreach',
    number: '04',
    engine: 'Lead Management CRM',
    title: '1-Click WhatsApp & Hostinger Email Outreach',
    subtitle: 'Send formatted, category-specific pitches without retyping a single message.',
    problem:
      'Copy-pasting messages manually wastes hours, breaks WhatsApp bold/bullet formatting, and leads to sending the wrong demo link to the wrong client.',
    functions: [
      'Custom Outreach Drafts: choose a category preset or write your own WhatsApp and Email draft once and reuse it across multiple contacts.',
      'Dynamic placeholders like {{businessName}} automatically personalize each message with the target company name.',
      'WhatsApp launcher preserves *bold*, line breaks, and arrows; Hostinger SMTP sends direct emails from your own business domain.'
    ],
    exampleTitle: 'Example: Used Car Dealer WhatsApp Campaign',
    exampleStory:
      'Before calling 30 pre-owned car dealers, the rep edits the WhatsApp draft with the Automart demo link (automart.krgone.com). Clicking the WhatsApp icon beside "Kriyan Cars" opens the exact formatted message addressed to "Sir" with "*Kriyan Cars*" already filled in.',
    exampleMetrics: [
      { label: 'Channels', value: 'WhatsApp + SMTP' },
      { label: 'Formatting', value: 'Bold & Bullets' },
      { label: 'Personalization', value: 'Auto Company Name' }
    ],
    livePath: '/contact-directory',
    liveLabel: 'Try Outreach Directory',
    icon: MessageSquare
  },
  {
    id: 'pipeline-activities',
    number: '05',
    engine: 'Lead Management CRM',
    title: 'Visual Sales Pipeline & Activity Reminders',
    subtitle: 'Track every deal from first call to Won and never miss a follow-up.',
    problem:
      'Good prospects go cold simply because nobody remembered to call back on the promised day.',
    functions: [
      '6-stage Visual Sales Pipeline: New Leads → Contacted → Qualified → Proposal → Won / Lost.',
      'Quick Activity logging for Calls, WhatsApp, Emails, Meetings, and Product Demos with outcomes and Next Follow-Up Date.',
      'Automatic Today, Overdue, and Upcoming follow-up buckets on the Dashboard and Activities screen.'
    ],
    exampleTitle: 'Example: Closing a Hospital CRM Deal',
    exampleStory:
      'A telecaller contacts Sunrise Hospital and logs "Interested — send proposal". The deal moves to Proposal with a follow-up date set for Wednesday. On Wednesday morning, it appears in Today\'s Priority Queue until closed as Won (₹1,20,000).',
    exampleMetrics: [
      { label: 'Pipeline Stages', value: '6 Clear Stages' },
      { label: 'Activity Types', value: 'Call / WA / Email / Demo' },
      { label: 'Follow-Ups', value: 'Today & Overdue' }
    ],
    livePath: '/businesses',
    liveLabel: 'Open Sales Pipeline',
    icon: Building2
  },
  {
    id: 'marketing-os',
    number: '06',
    engine: 'Lead Management CRM',
    title: 'Marketing OS — Channels, SOPs & Schedule',
    subtitle: 'Turn outreach and marketing into a measurable weekly routine.',
    problem:
      'Teams try LinkedIn, Cold Calling, or Ads inconsistently without tracking which channel actually brings qualified leads and closed deals.',
    functions: [
      'Define active Marketing Channels (LinkedIn, WhatsApp, Cold Calling, Email, Ads) with clear purpose.',
      'Set repeatable Marketing SOPs (daily or weekly activity targets) and a 7-day execution schedule.',
      'Measure Target vs. Actual effort and Leads → Qualified → Won conversion per channel, plus Manager Continue/Pause/Scale Insights.'
    ],
    exampleTitle: 'Example: Weekly Channel Review',
    exampleStory:
      'Over 30 days, the team logs 40 WhatsApp outreach batches (18 leads, 4 won) and 20 LinkedIn posts (6 leads, 0 won). Using Channel Performance, the Manager logs an Insight to scale WhatsApp campaigns and refine LinkedIn messaging.',
    exampleMetrics: [
      { label: 'Funnel View', value: 'Leads → Qual → Won' },
      { label: 'Cadence', value: 'SOP Weekly Targets' },
      { label: 'Decisions', value: 'Continue / Scale' }
    ],
    livePath: '/marketing-os',
    liveLabel: 'Open Marketing OS',
    icon: Sparkles
  },
  {
    id: 'sales-performance',
    number: '07',
    engine: 'Sales Performance',
    title: 'KPIs, Targets, Achievements & Team Review',
    subtitle: 'Hold every salesperson accountable with real-time Target vs. Achievement tracking.',
    problem:
      'Without clear monthly KPIs and daily pacing, teams only realize targets were missed on the 30th of the month when it is too late.',
    functions: [
      'KPI Settings: define custom metrics by Currency (Revenue), Number (Demos/Calls), or Percentage (Conversion Rate).',
      'Target Setting Matrix & Achievement Entry Matrix for fast spreadsheet-like monthly and daily entry.',
      'Performance Dashboard (Today / This Week / This Month pacing), Team Review coaching notes, and exportable Reports.'
    ],
    exampleTitle: 'Example: Mid-Month Pacing & Coaching',
    exampleStory:
      'A Manager sets a ₹5,00,000 monthly revenue target and 20 Demos KPI for Rahul. By day 15, Achievement Entry shows ₹2,10,000 (42% vs. 50% expected pace). In Team Review, the Manager logs a coaching action to focus on Proposal follow-ups.',
    exampleMetrics: [
      { label: 'Pacing Views', value: 'Today / Week / Month' },
      { label: 'Entry Speed', value: 'Bulk Matrix Grid' },
      { label: 'Reviews', value: 'Gap & Coaching Log' }
    ],
    livePath: '/sales-performance/dashboard',
    liveLabel: 'Open Sales Performance',
    icon: Target
  },
  {
    id: 'security-demo',
    number: '08',
    engine: 'Security & Access',
    title: 'Browser-Only Live Demo & Admin-Approved Access',
    subtitle: 'Let prospects test safely while keeping your live company database protected.',
    problem:
      'Open sign-ups risk polluting live databases, while hiding the app behind a login wall makes it harder for prospects to explore.',
    functions: [
      'Live Demo Sandbox runs 100% in the visitor\'s browser using sample data with zero live database writes.',
      'Request Access creates a locked pending request that only the Super Admin can approve into their team or an isolated client workspace.',
      'Role-Based Permissions enforce what Managers, Salespeople, and Telecallers can edit.'
    ],
    exampleTitle: 'Example: Client Onboarding in 2 Clicks',
    exampleStory:
      'A prospective client tests KRG ONE PMS in Live Demo for 15 minutes, loves it, and submits "Request Access" with their company name. The Super Admin clicks "New Workspace" in Settings and their private company CRM is ready immediately.',
    exampleMetrics: [
      { label: 'Demo Storage', value: 'Browser Only' },
      { label: 'Signups', value: 'Admin Approved' },
      { label: 'Isolation', value: 'Per-Company Org' }
    ],
    livePath: '/settings',
    liveLabel: 'Open Settings & Access',
    icon: ShieldCheck
  }
];

const WORKFLOW_BY_ROLE = {
  manager: [
    {
      step: '01',
      title: 'Configure Company Workspace & Team',
      module: 'Settings',
      path: '/settings',
      description:
        'Set your organization name, monthly team revenue target, Hostinger SMTP business email credentials, and add or approve Telecallers and Salespeople.'
    },
    {
      step: '02',
      title: 'Structure Categories & Outreach Drafts',
      module: 'Contact Directory',
      path: '/contact-directory',
      description:
        'Customize your two-level Category → Sub-Category directory (e.g., Used Car Dealers, Hospitals, Schools) and save standard WhatsApp & Email templates.'
    },
    {
      step: '03',
      title: 'Import Leads & Assign Ownership',
      module: 'Bulk Import & Lead Data Master',
      path: '/bulk-import',
      description:
        'Upload prospect lists via CSV/Excel and distribute unassigned leads across your calling and field sales team so everyone has clear daily work.'
    },
    {
      step: '04',
      title: 'Set Monthly KPIs & Sales Targets',
      module: 'Sales Performance → Target Setting',
      path: '/sales-performance/target-setting',
      description:
        'Assign monthly revenue and activity targets (calls, demos, closures) for each salesperson in the Target Matrix.'
    },
    {
      step: '05',
      title: 'Monitor Daily Health & Run Weekly Reviews',
      module: 'Dashboard & Team Review',
      path: '/sales-performance/team-review',
      description:
        'Check Overdue follow-ups, At-Risk deals, Marketing OS channel ROI, and log weekly gap analysis & coaching notes for your team.'
    }
  ],
  rep: [
    {
      step: '01',
      title: 'Check Priority Follow-Ups at Start of Day',
      module: 'Dashboard',
      path: '/dashboard',
      description:
        'Open the Today and Overdue follow-up tabs first so promised callbacks and scheduled demos are handled before cold outreach.'
    },
    {
      step: '02',
      title: 'Filter Directory by Target Category',
      module: 'Contact Directory',
      path: '/contact-directory',
      description:
        'Select one Category and Sub-Category (for example, Automotive → Used Car Dealers) and confirm your active WhatsApp/Email outreach draft.'
    },
    {
      step: '03',
      title: 'Send 1-Click Personalized Outreach',
      module: 'Contact Directory',
      path: '/contact-directory',
      description:
        'Use the WhatsApp or Email buttons beside each contact to launch pre-formatted messages addressed cleanly to the prospect.'
    },
    {
      step: '04',
      title: 'Log Activity & Advance Pipeline Stage',
      module: 'Sales Pipeline & Activities',
      path: '/businesses',
      description:
        'Record the call or demo outcome, set the next follow-up date, and move qualified deals from Contacted → Qualified → Proposal → Won.'
    },
    {
      step: '05',
      title: 'Update Daily / Monthly Achievements',
      module: 'Sales Performance → Achievement Entry',
      path: '/sales-performance/achievement-entry',
      description:
        'Enter closed revenue and completed KPI numbers in Achievement Entry so the team dashboard stays accurate in real time.'
    }
  ]
};

const INDUSTRY_USE_CASES = [
  {
    industry: 'Used Car Dealerships',
    solutionSold: 'Website + Integrated Dealer CRM Pitch',
    challenge:
      'Calling dozens of pre-owned car dealers where only the showroom name and phone number are available, making manual message typing slow.',
    setup:
      'Create Category "Automotive → Used Car Dealers". Save a WhatsApp outreach draft showcasing your live Automart demo link with bullet highlights.',
    dailyFlow:
      'Filter to Used Car Dealers, send 1-click formatted WhatsApp pitches, call interested owners, move warm dealers to Proposal, and schedule 10-minute walkthroughs.',
    outcome: 'Consistent 30–50 targeted dealer outreaches per day with zero missed demo callbacks.'
  },
  {
    industry: 'Hospitals & Healthcare Clinics',
    solutionSold: 'Patient CRM / Website / Digital Marketing Services',
    challenge:
      'Hospital administrators rarely close on the first call; deals require multi-week follow-ups across reception, management, and founders.',
    setup:
      'Create Category "Healthcare" with Sub-Categories "Multi-Specialty Hospitals", "Dental Clinics", and "Diagnostic Centers". Configure Hostinger SMTP for formal proposals.',
    dailyFlow:
      'Send formal introductory emails via Hostinger SMTP, follow up on WhatsApp, log every administrator conversation in Activities, and monitor At-Risk alerts after 14 days.',
    outcome: 'Full conversation history per hospital so any manager can inspect deal progress instantly.'
  },
  {
    industry: 'Schools & Educational Institutes',
    solutionSold: 'Admission Lead CRM / ERP / Portal Software',
    challenge:
      'Seasonal peaks require fast bulk outreach across hundreds of schools and coaching centers tracked across multiple telecallers.',
    setup:
      'Upload school lists using Bulk Import, assign leads evenly in Lead Data Master, and set daily call/demo KPIs in Sales Performance.',
    dailyFlow:
      'Telecallers work strictly through assigned school leads and log outcomes; Managers track daily call & demo pacing in Sales Performance Dashboard.',
    outcome: 'Zero duplicate calling across telecallers and transparent daily accountability.'
  },
  {
    industry: 'Furniture & Industrial Manufacturers',
    solutionSold: 'B2B Dealer Portal / Custom Software / Sales Consulting',
    challenge:
      'High-ticket B2B deals need strict pipeline visibility and monthly revenue forecasting across field salespeople.',
    setup:
      'Track deal values on every pipeline card, assign monthly currency targets in Target Setting, and enable weekly Team Reviews.',
    dailyFlow:
      'Salespeople update Proposal values in Sales Pipeline and log closed orders in Achievement Entry; Leadership reviews won-deal conversion and pipeline coverage.',
    outcome: 'Accurate monthly revenue pacing and structured coaching where targets fall behind.'
  }
];

const MODULE_SUMMARY_ROWS = [
  { name: 'Dashboard', section: 'Lead CRM', purpose: 'Command center showing KPIs, Today/Overdue follow-ups, Lead Health, and Team Leaderboard.' },
  { name: 'Sales Pipeline', section: 'Lead CRM', purpose: '6-stage Kanban board (New → Won/Lost) with deal values and stage progression.' },
  { name: 'Contact Directory', section: 'Lead CRM', purpose: 'Two-level Category → Sub-Category directory with editable outreach drafts & 1-click WhatsApp/Email.' },
  { name: 'Lead Data Master', section: 'Lead CRM', purpose: 'Dense master table view with search, health filters, and bulk salesperson assignment.' },
  { name: 'Marketing OS', section: 'Lead CRM', purpose: 'Channel registry, weekly SOP targets, activity scheduler, funnel ROI, and manager insights.' },
  { name: 'Activities', section: 'Lead CRM', purpose: 'Complete log of Calls, WhatsApp, Emails, Meetings, Demos, and scheduled follow-ups.' },
  { name: 'Bulk Import', section: 'Lead CRM', purpose: 'Fast CSV/Excel prospect importer to onboard large contact lists cleanly.' },
  { name: 'Sales Performance', section: 'Performance', purpose: 'Real-time Target vs. Achievement pacing across Today, This Week, and This Month.' },
  { name: 'Target Setting & Entry', section: 'Performance', purpose: 'Spreadsheet-style matrices to set monthly KPI targets and record actual achievements.' },
  { name: 'Team Review & Reports', section: 'Performance', purpose: 'Manager gap analysis, coaching notes, and exportable performance summaries.' },
  { name: 'Settings & Approvals', section: 'Administration', purpose: 'Hostinger SMTP setup, team management, role permissions, and Super Admin approval queue.' }
];

export const ProductDeck: React.FC<ProductDeckProps> = ({ user }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<DeckTab>('slides');
  const [slideIndex, setSlideIndex] = useState(0);
  const [workflowRole, setWorkflowRole] = useState<'manager' | 'rep'>('manager');

  const isAuthenticated = Boolean(user);
  const activeSlide = PRESENTATION_SLIDES[slideIndex];
  const SlideIcon = activeSlide.icon;

  const handleLiveJump = (path: string) => {
    if (isAuthenticated) {
      navigate(path);
    } else {
      navigate('/login');
    }
  };

  const handlePrintProductNote = () => {
    setActiveTab('product-note');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const content = (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span>KRG ONE PMS</span>
            <span aria-hidden="true">·</span>
            <span>Client Presentation & User Guide</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Product Presentation Deck & Use-Case Manual
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Walk clients through every module with real examples, or share the printable Product Note after your demo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Sign In</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintProductNote}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save Product Note (PDF)</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-slate-100 p-1 rounded-xl inline-flex flex-wrap gap-1 print:hidden" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'slides'}
          onClick={() => setActiveTab('slides')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'slides' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Presentation className="w-4 h-4 text-blue-600" />
          <span>Client Pitch Slides (8)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'workflows'}
          onClick={() => setActiveTab('workflows')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'workflows' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4 text-indigo-600" />
          <span>How to Use (Workflows)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'use-cases'}
          onClick={() => setActiveTab('use-cases')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'use-cases' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Briefcase className="w-4 h-4 text-emerald-600" />
          <span>Industry Examples</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'product-note'}
          onClick={() => setActiveTab('product-note')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'product-note' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-4 h-4 text-slate-700" />
          <span>Full Product Note</span>
        </button>
      </div>

      {/* TAB 1: CLIENT PITCH SLIDES */}
      {activeTab === 'slides' && (
        <div className="space-y-4 print:hidden">
          {/* Slide Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {PRESENTATION_SLIDES.map((s, idx) => {
              const isCurrent = idx === slideIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIndex(idx)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className={`text-[11px] font-mono tabular-nums font-bold ${isCurrent ? 'text-blue-300' : 'text-slate-400'}`}>
                    {s.number}
                  </div>
                  <div className="text-xs font-semibold truncate mt-0.5">{s.title}</div>
                </button>
              );
            })}
          </div>

          {/* Active Slide Card */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {/* Slide Header */}
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-50/70">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <SlideIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-medium tabular-nums">
                    <span>Slide {activeSlide.number} of 0{PRESENTATION_SLIDES.length}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-700 font-semibold">{activeSlide.engine}</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">{activeSlide.title}</h2>
                  <p className="text-sm text-slate-600 mt-0.5">{activeSlide.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLiveJump(activeSlide.livePath)}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center"
              >
                {isAuthenticated ? <ExternalLink className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isAuthenticated ? activeSlide.liveLabel : 'Sign In / Try Live Demo'}</span>
              </button>
            </div>

            {/* Slide Body: Problem + Functions on Left, Real Example on Right */}
            <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left 7 Columns */}
              <div className="lg:col-span-7 space-y-6">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    The Business Problem It Solves
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{activeSlide.problem}</p>
                </div>

                <div className="pt-5 border-t border-slate-100 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Key Features & Functions Included
                  </h3>
                  <ul className="space-y-2.5">
                    {activeSlide.functions.map((fn, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-800 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                        <span>{fn}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right 5 Columns: Real Example */}
              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Practical Client Example
                  </div>
                  <h4 className="text-base font-bold text-slate-900">{activeSlide.exampleTitle}</h4>
                  <p className="text-sm text-slate-700 leading-relaxed">{activeSlide.exampleStory}</p>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-200">
                  {activeSlide.exampleMetrics.map((m) => (
                    <div key={m.label}>
                      <div className="text-[11px] text-slate-500 font-medium">{m.label}</div>
                      <div className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">{m.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Slide Footer Navigation */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={slideIndex === 0}
                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                className="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous Slide</span>
              </button>

              <span className="text-xs text-slate-500 font-medium tabular-nums hidden sm:inline">
                {slideIndex + 1} / {PRESENTATION_SLIDES.length}
              </span>

              <button
                type="button"
                disabled={slideIndex === PRESENTATION_SLIDES.length - 1}
                onClick={() => setSlideIndex((i) => Math.min(PRESENTATION_SLIDES.length - 1, i + 1))}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Next Slide</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HOW TO USE (ROLE-BASED WORKFLOWS) */}
      {activeTab === 'workflows' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Step-by-Step Application Workflows</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Follow these simple daily and weekly steps depending on your role inside KRG ONE PMS.
              </p>
            </div>

            <div className="bg-slate-100 p-1 rounded-xl inline-flex gap-1 self-start">
              <button
                type="button"
                onClick={() => setWorkflowRole('manager')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  workflowRole === 'manager' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Founder / Manager Flow
              </button>
              <button
                type="button"
                onClick={() => setWorkflowRole('rep')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  workflowRole === 'rep' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Telecaller / Salesperson Flow
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {WORKFLOW_BY_ROLE[workflowRole].map((item) => (
              <div
                key={item.step}
                className="py-5 first:pt-1 last:pb-1 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="flex items-start gap-4 max-w-3xl">
                  <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-mono text-sm font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {item.step}
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-blue-700 font-semibold">{item.module}</div>
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                </div>

                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => navigate(item.path)}
                    className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center"
                  >
                    <span>Open Screen</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: INDUSTRY EXAMPLES & USE CASES */}
      {activeTab === 'use-cases' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:hidden">
          {INDUSTRY_USE_CASES.map((uc, index) => (
            <div key={uc.industry} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="space-y-1 pb-3 border-b border-slate-100">
                <div className="text-xs text-slate-500 font-medium tabular-nums">
                  Example 0{index + 1} · {uc.solutionSold}
                </div>
                <h3 className="text-lg font-bold text-slate-900">{uc.industry}</h3>
              </div>

              <div className="space-y-3 text-sm leading-relaxed">
                <div>
                  <span className="font-semibold text-slate-900">Challenge: </span>
                  <span className="text-slate-600">{uc.challenge}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Setup in PMS: </span>
                  <span className="text-slate-600">{uc.setup}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Daily Execution: </span>
                  <span className="text-slate-600">{uc.dailyFlow}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs font-semibold text-emerald-800">
                <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Outcome: {uc.outcome}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: FULL PRINTABLE PRODUCT NOTE */}
      {activeTab === 'product-note' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 md:p-10 space-y-8 print:border-0 print:p-0 print:rounded-none">
          {/* Document Header */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Compass className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">KRG ONE PMS</h2>
                <p className="text-xs font-semibold text-blue-700">
                  Product Note & Functional Overview · Sales Management System
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-600 sm:text-right space-y-0.5">
              <div className="font-bold text-slate-900">KRGONE Business Consulting & Technologies</div>
              <div>www.krgone.com · +91 7300300330</div>
              <div>gajendraysharma@gmail.com</div>
            </div>
          </div>

          {/* Executive Summary */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">1. Product Overview</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              KRG ONE PMS is an all-in-one Sales Management System designed for business founders, sales managers,
              telecallers, and field sales teams. It combines a <strong>Lead Management CRM</strong> and a{' '}
              <strong>Sales Performance Management</strong> suite inside one simple workspace—eliminating scattered
              spreadsheets, missed follow-ups, and blind spots in monthly revenue targets.
            </p>
          </section>

          {/* Two Engines */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Engine 1: Lead Management CRM</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Handles bulk lead imports, 2-level categorized contact directories, custom category-wise WhatsApp &
                Hostinger Email outreach, visual 6-stage pipeline tracking, follow-up activity reminders, and Marketing OS
                channel discipline.
              </p>
            </div>
            <div className="border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Target className="w-4 h-4 text-indigo-600" />
                <span>Engine 2: Sales Performance Management</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Drives accountability through custom KPI definitions, monthly/weekly/daily target setting, matrix
                achievement entry, live salesperson pacing scorecards, manager coaching reviews, and exportable reports.
              </p>
            </div>
          </section>

          {/* Complete Module Reference Table */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              2. Complete Module & Function Directory
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Module</th>
                    <th className="py-2.5 px-4">Section</th>
                    <th className="py-2.5 px-4">Core Function & Business Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {MODULE_SUMMARY_ROWS.map((row) => (
                    <tr key={row.name}>
                      <td className="py-2.5 px-4 font-bold text-slate-900 whitespace-nowrap">{row.name}</td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{row.section}</td>
                      <td className="py-2.5 px-4 text-slate-700 leading-relaxed">{row.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Access & Security */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              3. Roles, Governance & Live Demo Access
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="font-bold text-slate-900">Manager / Founder</div>
                <p className="text-slate-600 leading-relaxed">
                  Full control over team members, category setup, bulk allocation, KPI target setting, coaching reviews,
                  and workspace settings.
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="font-bold text-slate-900">Salesperson & Telecaller</div>
                <p className="text-slate-600 leading-relaxed">
                  Focused daily workspace for outreach, activity logging, pipeline stage updates, and entering achieved
                  deal progress.
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="font-bold text-slate-900">Demo & Admin Approval</div>
                <p className="text-slate-600 leading-relaxed">
                  Includes a browser-only Live Demo sandbox for risk-free evaluation plus Super Admin approval before any
                  new account accesses live cloud data.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );

  if (isAuthenticated) {
    return content;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 antialiased">
      {content}
    </div>
  );
};
