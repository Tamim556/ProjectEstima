/**
 * Help Center text. Inline markup: **bold**, and [Label](/path) for an "open this page" chip.
 * Button and field names must match the screens; update them together.
 */
export interface Section {
  title: string;
  text?: string;
  steps?: string[];
  bullets?: string[];
}

export interface Article {
  slug: string;
  title: string;
  summary: string;
  sections: Section[];
}

export interface Topic {
  title: string;
  articles: Article[];
}

export const HELP_UPDATED = '13 December 2026';

export const TOPICS: Topic[] = [
  {
    title: 'Getting started',
    articles: [
      {
        slug: 'overview',
        title: 'What ProjectEstima does',
        summary: 'Estimate what a software project will cost, who will build it and when it can be delivered.',
        sections: [
          {
            title: 'The idea',
            text: 'Every project has two phases. First you make a **quotation**: describe the project as panels (modules), add third-party APIs and extra tasks, and the system calculates the budget and the delivery deadline. You send the quotation to the client. When the client approves it, **delivery** starts: you assign developers, follow the timeline and record actual work against the quoted price.',
          },
          {
            title: 'The usual order',
            steps: [
              'Add your team in [Developers](/developers).',
              'Add the services you integrate with in the [API Catalog](/apis).',
              'Check company details and calculation values in [Settings](/settings).',
              'Create a project in [Projects](/projects) and follow the quotation wizard.',
              'Save the price, download the client quotation and send it.',
              'When the client agrees, click **Client approved**. If not, click **Client rejected** and revise it.',
              'After approval, assign developers and start delivery.',
              'Record actual hours and expenses while the project runs.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Press the **?** button at the top of any page to open the guide for that page.',
              'You only see the menu items your role allows.',
              'The sun or moon button switches between light and dark mode.',
            ],
          },
        ],
      },
      {
        slug: 'first-estimate',
        title: 'Your first quotation',
        summary: 'From an empty project to a quotation you can send.',
        sections: [
          {
            title: 'Steps',
            steps: [
              'Open [Projects](/projects) and click **New estimation**.',
              'Fill in the project information. Add the **Client budget** and **Client deadline** if the client gave them. Click **Create and continue**.',
              'On **Panels**, click **Add panel** for each module, such as Admin panel or Customer portal.',
              'On **APIs**, click **Add integration** for each outside service. Skip this if there are none.',
              'On **Extra costs**, click **Add task or expense** for design, hosting, testing and similar work.',
              'On **Price & deadline**, check the figures and the delivery date, then click **Save as estimate version**.',
              'On **Send quotation**, check the budget and deadline against the client’s, and download the **Client quotation** PDF.',
              'Back on the project page, click **Mark as sent**. When the client replies, click **Client approved** or **Client rejected**.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'The **Live estimate** box beside steps 1 to 4 updates as you add things.',
              'You can leave the wizard at any time. Open the project and click **Wizard** to return.',
              'Always read the **Warnings** before approving. They point to missing or doubtful input.',
            ],
          },
        ],
      },
      {
        slug: 'sign-in',
        title: 'Sign in and password',
        summary: 'How to get in, stay safe and recover access.',
        sections: [
          {
            title: 'Sign in',
            steps: ['Open the sign-in page.', 'Enter your **Email** and **Password**.', 'Click **Sign in**.'],
          },
          {
            title: 'Forgot your password',
            steps: [
              'Click **Forgot your password?** on the sign-in page.',
              'Enter your email and click **Send reset link**.',
              'Open the link, enter the new password twice and click **Update password**.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Email sending is not set up yet. Ask your administrator for the reset link, which is written to the server log.',
              'A password needs at least 4 characters, for example 4 digits.',
              'Five wrong passwords lock the account for 15 minutes.',
              'Use the log out button at the top right when you finish on a shared computer.',
            ],
          },
        ],
      },
      {
        slug: 'roles',
        title: 'Roles and what you can see',
        summary: 'Your role decides which pages and figures are available to you.',
        sections: [
          {
            title: 'Default roles',
            bullets: [
              '**Super Admin** and **Admin**: everything.',
              '**Project Manager**: everything except system settings and user management.',
              '**Team Lead**: projects, panels, assignments, developers and actual progress. No costs or salaries.',
              '**Developer**: the dashboard and only the projects they are assigned to.',
              '**Viewer**: can look at projects, developers, costs and reports, but cannot change anything.',
            ],
          },
          {
            title: 'Good to know',
            bullets: ['An administrator can change what each role may do in **Settings**, on the **Roles** tab.'],
          },
        ],
      },
      {
        slug: 'active-inactive',
        title: 'Active and inactive records',
        summary: 'Hide records you no longer use without deleting them.',
        sections: [
          {
            title: 'Switch a record off or on',
            steps: [
              'Find the record in Developers, Projects, API Catalog or the Users tab.',
              'Click the switch in the status column. The change is saved at once.',
              'To bring it back, click **All**, find the record and click the switch again.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              '**Active** shows active records only. **All** shows active and inactive together.',
              'The dashboard counts only active projects and developers.',
              'An inactive developer keeps existing assignments but cannot be given new ones.',
              'An inactive API cannot be added to a project.',
              'An inactive project still books its developers’ time, so nobody is double-booked.',
              'Deleting is different: deleted records do not appear, even under **All**.',
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'Dashboard',
    articles: [
      {
        slug: 'dashboard',
        title: 'Dashboard',
        summary: 'A quick picture of projects, budgets, workload and deadlines.',
        sections: [
          {
            title: 'What you see',
            text: 'Open it from [Dashboard](/dashboard).',
            bullets: [
              '**Cards**: project and developer counts, estimated and actual budget, upcoming deadlines.',
              '**Monthly project budget**: estimated budget grouped by the month projects start.',
              '**Estimated vs actual budget** and **Project cost comparison**: project by project.',
              '**Project status distribution**: how many projects are in each status.',
              '**Developer workload today**: how much of each developer is already booked.',
              '**Upcoming deadlines** and **Recent projects**: click a name to open it.',
            ],
          },
          {
            title: 'Good to know',
            bullets: ['A deadline shown in red with **(overdue)** has passed.', 'Money figures appear only if your role can view costs.'],
          },
        ],
      },
    ],
  },
  {
    title: 'Projects',
    articles: [
      {
        slug: 'projects',
        title: 'Project list',
        summary: 'Find, filter and open your projects.',
        sections: [
          {
            title: 'Find a project',
            steps: [
              'Open [Projects](/projects).',
              'Type in **Search**, or choose a status or project type.',
              'Click the project name to open it, or the pencil to edit it.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              '**Status** is the progress of the project. The **Active** switch only controls whether it shows in the Active view.',
              'Click **New estimation** to start a new project.',
            ],
          },
        ],
      },
      {
        slug: 'new-project',
        title: 'Create a project',
        summary: 'Step 1 of the estimation wizard: the basic information.',
        sections: [
          {
            title: 'Create it',
            steps: [
              'Click **New estimation** in [Projects](/projects).',
              'Enter **Project name** and **Project code** (unique, such as HRM-001), then pick the **Client name** from the dropdown (add clients in Settings > Clients).',
              'Choose one or more **Project type** values, **Project manager**, **Start date** and **Priority**.',
              'Set the **Currency**. An **Exchange rate** box appears only if it differs from the base currency.',
              'Click **Create and continue**.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Open **More options** to set the safety margin and profit. Blank uses the system values.',
              'The exchange rate is how many units of the project currency equal 1 unit of the base currency.',
            ],
          },
        ],
      },
      {
        slug: 'project-overview',
        title: 'Project overview and status',
        summary: 'The home page of one project.',
        sections: [
          {
            title: 'What you can do',
            text: 'Open a project from [Projects](/projects).',
            bullets: [
              'The **Quotation** tabs come first: Overview, Panels, APIs, Tasks & expenses, Price, Deadline and What-if teams.',
              'The **Delivery** tabs, Team and Tracking, unlock when the client approves the quotation.',
              'The bar at the top shows the stage and the next step, such as **Mark as sent** or **Client approved**.',
              'Click **Edit** to change the project information, or **Wizard** for the guided steps.',
              'Use **Change status…** to move the project forward.',
              '**Recent activity** lists who changed what.',
            ],
          },
          {
            title: 'Project statuses',
            bullets: [
              '**Draft**: being set up.',
              '**Estimated**: a price has been saved. The quotation is ready to send.',
              '**Sent**: the quotation is with the client.',
              '**Rejected**: the client said no. Revise the scope or price and save a new version.',
              '**Approved**: the client agreed. The price and deadline are now the baseline and delivery can start.',
              '**In Progress**, **On Hold**, **Completed**: you set these from **Change status…**.',
              '**Cancelled**: stopped. It can be returned to Draft.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Completed and cancelled projects cannot be edited.',
              'After approval, later changes do not alter the approved baseline.',
            ],
          },
        ],
      },
      {
        slug: 'panels',
        title: 'Panels and modules',
        summary: 'The parts of the software you are going to build.',
        sections: [
          {
            title: 'Add a panel',
            steps: [
              'Open the project and choose the **Panels** tab.',
              'Click **Add panel** and enter a **Panel name**.',
              'Choose frontend, backend and database **complexity**.',
              'Enter hours, or enter the **Number of screens** and **Number of CRUD modules** and leave hours blank.',
              'Tick **Requires authentication** or **Requires roles & permissions** if needed, then save.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'The hours in the table already include complexity multipliers and overheads, so they can be higher than what you typed.',
              'Blank QA hours are calculated as a percentage of development hours.',
              'Use the pencil to edit and the bin to remove. Both recalculate the estimate.',
            ],
          },
        ],
      },
      {
        slug: 'project-apis',
        title: 'Third-party APIs in a project',
        summary: 'Outside services the project connects to, with their cost.',
        sections: [
          {
            title: 'Add an integration',
            steps: [
              'Open the project and choose the **APIs** tab.',
              'Click **Add integration** and pick an **API from catalog**.',
              'Choose a **Panel** (or Project-wide) and a **Developer**.',
              'Leave hours and costs blank to use the catalog values, then save.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Setup cost is part of the quotation. Monthly and annual subscriptions are shown separately.',
              'An API missing from the list? Add it in the [API Catalog](/apis) first.',
            ],
          },
        ],
      },
      {
        slug: 'team',
        title: 'Team and assignments',
        summary: 'Who works on which panel, and for how much of their day.',
        sections: [
          {
            title: 'Assign a developer',
            text: 'Available after the client approves the quotation.',
            steps: [
              'Open the project and choose the **Team** tab.',
              'Click **Assign developer** and choose **Panel**, **Developer** and **Role**.',
              'Set **Allocation %**: 50 means half of each working day.',
              'Leave **Assigned hours** blank to share the panel’s remaining hours.',
              'Set the dates and save.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'A developer cannot be booked above the maximum allocation across all projects. The message shows what they are already booked on.',
              'Assigned hours must fit between the start and end dates.',
              'Work with no developer is priced at default rates and raises a warning.',
              'The availability table below the list shows how much time each developer has left.',
            ],
          },
        ],
      },
      {
        slug: 'expenses',
        title: 'Tasks and expenses',
        summary: 'Everything that is not a panel: design, hosting, testing, licences.',
        sections: [
          {
            title: 'Add a task or expense',
            steps: [
              'Open the project and choose the **Tasks & expenses** tab.',
              'Click **Add task or expense**, then enter a name and **Category**.',
              'For work, enter **Estimated hours** and a developer. For a purchase, enter a **Fixed cost**.',
              'For a repeating cost, set **Fixed cost recurs** to Monthly or Annual, then save.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Repeating costs are not added to the quotation. They are listed as recurring costs.',
              'UI/UX and architecture tasks happen before development. Testing and deployment happen after it.',
            ],
          },
        ],
      },
      {
        slug: 'estimate',
        title: 'Estimate, approve and report',
        summary: 'Read the figures, save a version, approve it and send it to the client.',
        sections: [
          {
            title: 'Save and approve',
            steps: [
              'Open the project and choose the **Estimate** tab.',
              'Check the cost calculation, cost lines and **Warnings**.',
              'Click **Save as estimate version**.',
              'Click **Approve** on the version that should be the baseline.',
              'Click **PDF**, **Excel** or **CSV** to create and download a report.',
            ],
          },
          {
            title: 'Raise or lower the price',
            steps: [
              'On the **Price** tab, find the **Adjust price** box.',
              'Choose **Increase** or **Decrease**, then **By** percent or amount. Or choose **Set the final price** and type the price you want.',
              'Check the **New price** line, then click **Apply**.',
              'Click **Save as estimate version** so the quotation PDF uses the new price.',
              'Click **Remove adjustment** to go back to the calculated price.',
            ],
          },
          {
            title: 'What the figures mean',
            bullets: [
              '**Internal cost**: what the project costs you.',
              '**Client quotation**: internal cost plus contingency and profit.',
              '**Recurring**: subscriptions and repeating costs per month and year.',
              '**Completion date**: the calculated delivery date.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'A saved version never changes, even if salaries or settings change later.',
              'An estimate that cannot be scheduled cannot be approved.',
            ],
          },
        ],
      },
      {
        slug: 'timeline',
        title: 'Timeline and deadline',
        summary: 'A Gantt chart of the calculated schedule.',
        sections: [
          {
            title: 'Explore the schedule',
            steps: [
              'Open the project and choose the **Timeline** tab.',
              'Choose **Panel-wise**, **Task-wise** or **Developer-wise**, and zoom by Day, Week or Month.',
              'Change **Start date** to preview a different start. Click **Save start date** to keep it.',
              'Under **Extra task dependencies**, choose what to finish first and what starts after it.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Orange bars are the critical path. A delay there delays the whole project.',
              'Weekends and public holidays are skipped.',
              'The date comes from dependencies and each developer’s daily capacity, not just total hours divided by people.',
              'Personal leave calendars are not included.',
            ],
          },
        ],
      },
      {
        slug: 'tracking',
        title: 'Actual tracking',
        summary: 'Record real progress and cost, and compare them with the estimate.',
        sections: [
          {
            title: 'Record work',
            steps: [
              'Open the project and choose the **Tracking** tab.',
              'Type the **Complete %** for each panel. It saves when you leave the box.',
              'Click **Record actual** and choose Labor (developer and hours) or Expense (amount).',
              'Check the date and save. Use the pencil to correct an entry.',
            ],
          },
          {
            title: 'What it shows',
            bullets: [
              '**Progress**, and actual against estimated hours and cost.',
              '**Budget variance** and **Forecast at completion**.',
              '**Developer productivity**: earned hours divided by actual hours. Above 1 is faster than estimated.',
            ],
          },
          {
            title: 'Good to know',
            bullets: ['Labour is priced at the developer’s hourly rate at the time you record it.'],
          },
        ],
      },
    ],
  },
  {
    title: 'Developers',
    articles: [
      {
        slug: 'developers',
        title: 'Developers',
        summary: 'Your team, their rates, workload and availability.',
        sections: [
          {
            title: 'Add a developer',
            steps: [
              'Open [Developers](/developers) and click **Add developer**.',
              'Enter name, employee ID, email, designation and skills.',
              'Enter **Monthly salary**, working days per month and hours per day.',
              'Choose the joining date and availability, then save.',
            ],
          },
          {
            title: 'Developer profile',
            text: 'Click a name in the list to see rates, today’s allocation, available capacity and assigned projects. Use **Edit** or **Delete** there.',
          },
          {
            title: 'Good to know',
            bullets: [
              'Hourly rate = monthly salary ÷ (working days × hours per day). It is calculated for you.',
              'Click the pencil in the list to edit a developer.',
              'Use **Departments** to add, rename or delete departments.',
              'A developer marked **Unavailable** cannot be assigned.',
              'Only roles with salary access see salaries and rates.',
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'API Catalog',
    articles: [
      {
        slug: 'api-catalog',
        title: 'Third-party API catalog',
        summary: 'A reusable list of services, so you enter their hours and prices only once.',
        sections: [
          {
            title: 'Add an API',
            steps: [
              'Open the [API Catalog](/apis) and click **Add API**.',
              'Enter name, provider, category and integration complexity.',
              'Enter the estimated hours, setup cost and subscriptions, then save.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Changing the catalog does not change integrations already added to projects.',
              'Switch an API off to stop it being added to new work.',
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'Estimations and scenarios',
    articles: [
      {
        slug: 'estimations',
        title: 'Estimations',
        summary: 'Every saved estimate version, across all projects.',
        sections: [
          {
            title: 'Look up an estimate',
            steps: ['Open [Estimations](/estimations).', 'Search for the project.', 'Click the project name to open its **Estimate** tab.'],
          },
          {
            title: 'Good to know',
            bullets: ['Each version keeps the inputs it was calculated from.', 'Saving and approving happen inside the project.'],
          },
        ],
      },
      {
        slug: 'scenarios',
        title: 'Scenarios',
        summary: 'Compare different teams before you decide.',
        sections: [
          {
            title: 'Compare teams',
            steps: [
              'Open [Scenarios](/scenarios) and pick a project.',
              'Click **New scenario** and give it a name.',
              'Add team members and click **Calculate this team**, or click **Use current assignments**.',
              'Make a second scenario and compare cost, date and workload side by side.',
              'Click **Approve** on the one you choose. **Edit** changes a scenario and recalculates it.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              '**Best** marks the lowest cost or the earliest date.',
              'Creating a scenario changes nothing in the project. Approving it replaces the current assignments.',
              'The project needs at least one panel.',
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'Reports',
    articles: [
      {
        slug: 'reports',
        title: 'Reports',
        summary: 'Download the estimate as PDF, Excel or CSV.',
        sections: [
          {
            title: 'Create a report',
            steps: [
              'Open a project’s **Estimate** tab and save an estimate if there is none.',
              'Click **PDF**, **Excel** or **CSV** beside the version.',
              'Find earlier files in [Reports](/reports) and click **Download**.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Company name, logo and terms on the report come from **Settings**, on the **Company** tab.',
              'PDF reports support Latin characters only.',
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'Settings',
    articles: [
      {
        slug: 'settings',
        title: 'Company and project defaults',
        summary: 'Your company details and the starting values for new projects.',
        sections: [
          {
            title: 'Company details',
            steps: [
              'Open [Settings](/settings), on the **Company** tab.',
              'Enter company name, contacts and terms and conditions.',
              'Choose a logo (PNG or JPEG under 500 KB) and click **Save**.',
            ],
          },
          {
            title: 'Project defaults',
            bullets: [
              'Base currency, working days per month, default priority and project type.',
              'The maximum allocation a developer may be booked to.',
            ],
          },
          {
            title: 'Good to know',
            bullets: ['Only administrators see Settings by default.', 'Changes affect new calculations only.'],
          },
        ],
      },
      {
        slug: 'calculation',
        title: 'Calculation values and holidays',
        summary: 'The numbers behind every estimate.',
        sections: [
          {
            title: 'Calculation tab',
            text: 'Open [Settings](/settings) and choose **Calculation**. Change the values and click **Save**.',
            bullets: [
              'Complexity multipliers and database overhead.',
              'Hours per screen and per CRUD module, authentication and role hours.',
              'QA, project management, contingency and profit percentages.',
              'Default hourly rates, daily hours and weekend days.',
            ],
          },
          {
            title: 'Clients',
            steps: [
              'Choose the **Clients** tab.',
              'Click **Add client**, enter the name (and contact details if you like) and save.',
              'Use the pencil to edit, the switch to make a client inactive, or the bin to delete one.',
              'A client that still has projects cannot be deleted. Switch it to inactive instead.',
              'Active clients appear in the **Client name** dropdown on the project form.',
            ],
          },
          {
            title: 'Public holidays',
            steps: ['Choose the **Public holidays** tab.', 'Enter a date and name.', 'Click **Add holiday**. Use the pencil to change one.'],
          },
          {
            title: 'How the price is built',
            bullets: [
              'Internal cost = development + API setup + infrastructure and other expenses.',
              'Contingency = internal cost × contingency %.',
              'Profit = (internal cost + contingency) × profit %.',
              'Client quotation = internal cost + contingency + profit.',
            ],
          },
        ],
      },
      {
        slug: 'users',
        title: 'Users and roles',
        summary: 'Who can sign in and what they can do.',
        sections: [
          {
            title: 'Add a user',
            steps: [
              'Open [Settings](/settings) and choose the **Users** tab.',
              'Click **Add user** and enter name, email, role and an initial password.',
              'For a developer account, choose the **Developer profile** so they see their projects.',
              'Save and give the person their password safely.',
            ],
          },
          {
            title: 'Good to know',
            bullets: [
              'Change a role from the drop-down in the list.',
              'Use the pencil to edit name, email, password or developer profile.',
              'Switch a user off to stop them signing in.',
              'On the **Roles** tab, tick or untick permissions. Super Admin cannot be changed.',
            ],
          },
        ],
      },
    ],
  },
];

export const ARTICLES = TOPICS.flatMap((topic) => topic.articles);

const ROUTES: [RegExp, string][] = [
  [/^\/dashboard/, 'dashboard'],
  [/^\/projects\/new/, 'new-project'],
  [/^\/projects\/[^/]+\/wizard/, 'first-estimate'],
  [/^\/projects\/[^/]+/, 'project-overview'],
  [/^\/projects/, 'projects'],
  [/^\/developers/, 'developers'],
  [/^\/apis/, 'api-catalog'],
  [/^\/estimations/, 'estimations'],
  [/^\/scenarios/, 'scenarios'],
  [/^\/reports/, 'reports'],
  [/^\/settings/, 'settings'],
];
const TABS: Record<string, string> = {
  panels: 'panels',
  apis: 'project-apis',
  team: 'team',
  expenses: 'expenses',
  estimate: 'estimate',
  timeline: 'timeline',
  scenarios: 'scenarios',
  tracking: 'tracking',
};

/** The article that explains the page the user is currently on. */
export function helpFor(path: string, tab?: string | null): string {
  if (tab && /^\/projects\/[^/]+$/.test(path) && TABS[tab]) return TABS[tab];
  return ROUTES.find(([pattern]) => pattern.test(path))?.[1] ?? 'overview';
}
