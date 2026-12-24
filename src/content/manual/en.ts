import type { Manual } from "./types";

/** The back-office user guide in English (translated from th.ts; same sections, ids and pages). */
export const manual: Manual = {
  title: "Back-office user guide",
  description:
    "How to use each menu, the jobs to do every day, and common questions. Pages you can't open yet are marked; if you need one, ask the owner for the permission.",
  search: "Search the guide, e.g. deposit, withdraw, block",
  noResults: "Nothing matches that search. Try another word.",
  contents: "Contents",
  open: "Open this page",
  noAccess: "You can't open this page yet",
  mineOnly: "Only pages I can open",
  steps: "Steps",
  careful: "Watch out",

  start: {
    id: "start",
    title: "Getting started",
    items: [
      {
        title: "Signing in for the first time",
        text: "Sign in with the username and temporary password the owner gave you. You are taken to Account security to set your own password first (at least 6 characters, with both letters and numbers). If the site requires 2-step sign-in for all staff, the other menus stay closed until you have set it up.",
      },
      {
        title: "2-step sign-in",
        text: "Install a code app such as Google Authenticator on your phone, scan the QR code on Account security, and enter the 6-digit code from the app. From then on, every sign-in also asks for a code from the app. Never let anyone else use your phone or your codes.",
      },
      {
        title: "The main screen",
        text: "The left menu is grouped: tap a group's name to open its pages. A yellow number is how many jobs are waiting. The top bar has View site (the member site), the language switcher, and your account menu (Profile, Account security, Log out).",
      },
      {
        title: "Staff permissions",
        text: "Everyone sees only the menus their role allows. If you open a page you can't use, the page says which permission it needs: ask the owner or the person who manages staff.",
      },
      {
        title: "Everything is recorded",
        text: "Everything that touches money or settings (approving, rejecting, adjusting balances, editing members, changing settings) is recorded in the Activity log with the staff member's name, the time and the device used. Only ever work on your own account, and log out on shared computers.",
      },
    ],
  },

  daily: {
    id: "daily",
    title: "Every day",
    intro: "A checklist for your shift: go round it in this order all day.",
    steps: [
      "Open the Overview (the home page): look at “Jobs to do now”.",
      "Deposits, the “To check” tab: check and approve the deposits waiting, and match money in from LINE the system couldn't match by itself to the right deposit, or close it with a reason. The number on the menu is how many aren't finished.",
      "Withdrawals, the “To pay” tab: pay or refuse every withdrawal waiting. The number on the menu is how many aren't finished.",
      "When a deposit or withdrawal comes in, an alert shows at the top right of every page, with a sound (deposits and withdrawals sound different). Press its button, such as “Check it” or “Pay it”, to open it at once; the alert goes by itself once the item is handled. Turn the sound off, turn on desktop notifications, or press “Try an alert” from the bell button at the top.",
      "Game providers: look at game amounts not fully taken back (the number on the Game providers menu) and follow up with the member.",
      "Settings › LINE messages: read what customers have sent, then reply in the LINE app.",
      "Before handing over your shift: compare the balances under Site bank accounts with the banking apps. If they don't match, tell your supervisor.",
    ],
  },

  groups: [
    {
      id: "dashboard",
      title: "Overview",
      pages: [
        {
          id: "dash-overview",
          href: "/",
          title: "Full overview (where you land after signing in)",
          what: "Everything important on one page: the jobs to do now (deposits to check, withdrawals to pay, bank notices to review, game amounts not fully taken back, tournament prizes to pay), deposits, withdrawals and profit, the money in the site's bank accounts, summaries of the payment gateways, point activities and the tournament, and the latest deposits, withdrawals and staff top-ups. Everyone sees only the parts their permissions allow; if you can't see the overview, signing in opens the first menu page you can use instead.",
          steps: [
            "Start your shift at “Jobs to do now”: a yellow box has work waiting. Press it to go and do it on that page.",
            "Choose a period at the top to see another day's figures. The figures update by themselves every minute.",
            "Use the link at the end of each part to open its summary in full.",
            "Check the Pussy888 and 918Kiss cards: the agent's credit and today's money moved in and out. A card turns red when the agent's credit is below the line you set; top it up in the game's own back office before it runs out.",
          ],
        },
        {
          id: "dash-bank",
          href: "/dashboard/bank",
          title: "Bank accounts summary",
          what: "Money in and out on every channel over the period you choose: deposits, withdrawals, the net, the share of credit that went in automatically, jobs waiting, the deposit and withdrawal chart, deposit channels, LINE matching, game results, the cost of rewards, and the members who play the most.",
          steps: [
            "Choose a period at the top (Today, Yesterday, 7 days, 30 days, This month, Last month), or pick your own dates and press “Show this range”.",
            "Point at a chart to read each value, or press “View as table”.",
            "The figures update by themselves every minute while the page is open (the “Updates automatically” badge): no need to refresh.",
          ],
        },
        {
          id: "dash-gateway",
          href: "/dashboard/gateway",
          title: "Payment gateway summary",
          what: "QR deposits and the withdrawals paid through a payment gateway: how many requests, how many were paid, fees, a chart, and a breakdown by provider.",
        },
        {
          id: "dash-activities",
          href: "/dashboard/activities",
          title: "Point activities summary",
          what: "What members did with the lucky wheel, daily check-in, daily missions, the point shop and VIP levels: points given and spent, prize credit paid out, daily charts, and the latest wins.",
        },
        {
          id: "dash-tournament",
          href: "/dashboard/tournament",
          title: "Tournament summary",
          what: "This week's wager standings as they happen, settling finished weeks, and paying the prizes.",
          steps: [
            "When the week is over (from Monday 06:00), check last week's standings and press “Settle”. The places and their prizes are recorded, waiting to be paid.",
            "Check each place, then press “Pay prize” (the credit goes into the member's main balance with its turnover, playable at once) or “Don't pay” with a reason if you find play against the rules.",
          ],
          careful: [
            "Nothing is paid by itself: someone has to press pay.",
            "Paying a prize needs the permission to adjust member balances, and a prize can't be paid twice.",
          ],
        },
      ],
    },
    {
      id: "money",
      title: "Deposits, withdrawals and look-up",
      pages: [
        {
          id: "deposits",
          href: "/deposits",
          title: "Deposits",
          what: "Members' deposits on every channel in one table. Each row shows it all: the number, the status and how long it took, the channel and references, the payer, the account the money went into, the amount asked and what really came in, and the times. Money in from LINE that no deposit took is on this page too. QR deposits and deposits matched from LINE are credited by themselves without a check.",
          steps: [
            "The “To check” tab has the deposits waiting to be checked and the money in from LINE not tied to a deposit yet; the “Not paid yet” tab has the deposits members haven't paid yet. Both show everything, whenever it came. The page opens on “To check” while anything waits there, else on “Not paid yet” while a deposit waits to be paid. The number on the “Deposits” menu is the two tabs together: what is checked, matched, closed, credited or expired no longer counts, and it updates by itself every 15 seconds.",
            "A deposit to check: press “View slip”, then open the banking app and check the money really arrived in the account shown and matches to the satang. If it does, press “Approve”; if you can't find the money or the amount is different, press “Reject” with a reason (the member sees it).",
            "Money in without a deposit: check the amount, the payer and the account it came into. If it is a member's deposit, press “Match to a deposit” and choose it (the one the system thinks it is carries “Most likely”). If it isn't a deposit, or it was sent back, press “Close” with a reason.",
            "Search by deposit number, member name or phone, payer name or amount. A deposit number (pasted whole, with or without hyphens) is found in any period; anything else within the period chosen.",
            "Choose the period, the tab and how many rows “Per page” at the top. Press a number or the eye button to see the full record.",
          ],
          careful: [
            "Never approve a deposit from a slip alone: always see the money arrive in the banking app first.",
            "Approved money lands in the member's main balance at once and can be played straight away: nothing is moved into a game separately.",
            "A member with a red “Blocked” badge matches the blocklist: make sure before you do anything.",
            "A deposit that was already approved is only matched to money in later: it is never credited twice.",
            "A deposit marked “Held credit” came in while the customer was under a condition: the money is in, waiting for them to top it up on their home page.",
          ],
        },
        {
          id: "withdrawals",
          href: "/withdrawals",
          title: "Withdrawals",
          what: "Every member's withdrawal: the number, the status, the account to pay, how it was paid (a payment gateway or by hand), the amount asked and what was paid, and the times. Pay or refuse right from the row.",
          steps: [
            "The “To pay” tab has every withdrawal waiting; the page opens on it while anything waits. Check the name and number of the account to pay, the amount, and the member's history. The number on the “Withdrawals” menu is this tab's count, a payout still out at a payment gateway included; paid or refused ones no longer count.",
            "Choose how to pay: the “Send via …” button (followed by the payment gateway's name) sends real money to the member's account at once and can't be undone; or “Pay by hand”: transfer in the banking app, then enter the account you paid from, the reference number from the slip, attach the slip picture, and press “Record as paid”.",
            "If the withdrawal can't be paid (for example the account doesn't match, or you suspect fraud), press “Reject” with a reason. The money goes back into the member's wallet by itself.",
            "Search by withdrawal number, member name or phone, account number, reference or amount.",
          ],
          careful: [
            "A withdrawal paid by hand always needs the slip and the reference number. Once recorded it can't be changed.",
            "If sending through a payment gateway fails, check with the provider that the money hasn't left before you send again or pay by hand, so the member isn't paid twice.",
            "Full account numbers show only to staff who pay withdrawals.",
          ],
        },
        {
          id: "lookup",
          href: "/lookup",
          title: "Look up a reference",
          what: "Paste a reference a member sends (members copy it from the history on the member site) to see whose entry it is, the amount and where it stands. It takes deposit and withdrawal numbers, game move numbers and payment gateway numbers.",
          steps: [
            "Paste the whole number into “Reference” and press “Search”; with or without dashes, it's found.",
            "Press the member or the entry in the results to open it in full, then answer the member from what you see.",
          ],
        },
      ],
    },
    {
      id: "members",
      title: "Members",
      pages: [
        {
          id: "members-list",
          href: "/members",
          title: "All members",
          what: "Find members and see their details: the main balance (played with), turnover still required, points, money history, points history, game play, and the game username.",
          steps: [
            "Search by phone, name or username, then press the name to open the member.",
            "“Adjust”: choose credit or points, add or deduct, then enter the amount and a reason (at least 3 characters).",
            "“Edit details”: change the name, phone or bank account. A reason is always required. The birthday changes with “Edit birthday” (members enter theirs once).",
            "“Set password”: set a new site password for a member who forgot theirs.",
            "The games part: see the game username, bets waiting for a result, and the latest games. Members have no separate game account or password: the game system makes the player on their first game.",
            "Check a member's game play: in the games part press “Check play”, then pick the days (31 at most), a provider, or “Wins”, “Waiting” or “Refunded/voided”. Every transaction the game system took from or paid into the member's balance is listed, with the balance before and after; find one by its bet or round number. Press “Replay”, then “Open replay”, to see that round in the provider's own records.",
            "“Manage account”: suspend or reactivate, block, or close the account.",
            "The credit guard on a member's page: the condition they are under, their held credit and their conditions so far. Press “Lift condition / top up held credit” with a reason to free them and put the held credit into their balance at once (the turnover left can be cleared too).",
          ],
          careful: [
            "Make sure it really is the member before you change their phone or bank account.",
            "Use “Close member account” instead of deleting: there must be no balance, no bets waiting for a result and nothing pending, and that phone and bank account can't sign up again.",
            "If you adjusted by mistake, adjust back with the opposite entry and a reason. Never fix it any other way.",
            "A replay can be asked of the game system only while the back office server's IP is on the agent's IP list there. If it says the IP is refused, have an administrator add the IP it names. Some providers have no replays: their rows show no button.",
          ],
        },
        {
          id: "blocklist",
          href: "/blocklist",
          title: "Blocked members",
          what: "Block a bank account, a phone number or a full name. Blocked details can't sign up, sign in or withdraw, and matching members are signed out at once. Names are compared without titles (Mr, Ms…), against both the member's name and their bank account name.",
          careful: ["Unblocking needs a reason, and can also affect other members with the same details."],
        },
        {
          id: "referrals",
          href: "/referrals",
          title: "Referrals",
          what: "Members who brought others to sign up, ordered by the commission they earned. Press a name to see their line (levels 1 and 2).",
        },
      ],
    },
    {
      id: "reports",
      title: "Reports",
      pages: [
        {
          id: "all-transactions",
          href: "/reports/all",
          title: "All transactions",
          what: "Every money movement in the system in one place: members' wallets, game transactions (bets, payouts, refunds), the site's bank accounts, and points, newest first, with the balance after each, its reference and the staff member who did it. Use it to check what happened.",
          steps: [
            "Choose the period, then a tab for the kind (All, Member wallets, Game credit, Site bank accounts, Points).",
            "Search by member name or phone, reference, note or amount (an amount is found coming in or going out).",
            "Press a reference to see that entry in full, and press “Download CSV” to open it in Excel (needs the permission to export reports).",
          ],
          careful: ["The downloaded file holds member details: never pass it outside the team. Every download is recorded."],
        },
        {
          id: "transactions",
          href: "/transactions",
          title: "Member wallet movements",
          what: "Money in and out of every member's wallets, newest first. Filter by date, kind of entry or wallet, or search by entry number, phone or name. Press a reference to see that entry in full.",
        },
        {
          id: "reports-all",
          href: "/reports/daily",
          title: "All reports",
          what: "The reports sit in five menus: Finance reports (All transactions, Member wallet movements, Daily profit and loss, Monthly summary, Promo & reward costs, Deposits and withdrawals, Top 100 depositors, Staff balance adjustments), Member reports (New members and first deposits, Sign-up sources, First-deposit members, Members who never deposited, Turnover still owed, Top players, Member edit history, Failed member sign-ins), Promotion reports (Promotions and vouchers, Promotions claimed, Coupons used, Cashback and referrals, Referral commission paid, Weekly cashback), Activity reports (the Daily activity summary, then each activity's own records to check: Wheel spins, Daily check-ins, Missions done, Point shop trades, VIP level-ups, Welcome rewards, Point movements, Weekly tournament) and Game reports (Game bets, By game provider, the Pussy888 and 918Kiss reports). Staff activity is under the Staff menu.",
          steps: [
            "Open a report from the menu, then choose the period. The monthly summary opens on “This year”; the turnover still owed is as of now, with no period to choose.",
            "Each table has a totals row at the bottom.",
            "Press “Download CSV” to open it in Excel (needs the permission to export reports).",
          ],
          careful: [
            "The Staff activity report also needs the permission to view the Activity log; the member edit history and failed sign-ins need the permission to view members.",
            "Report files hold member details: never pass them outside the team.",
          ],
        },
      ],
    },
    {
      id: "games",
      title: "Games",
      pages: [
        {
          id: "games-amb",
          href: "/games",
          title: "On-site game providers",
          what: "Every game provider on the site: members play with their main balance directly, and every bet and payout arrives through a signed callback. The page shows the connection, the callback URL to set in the game system's back office, every provider, bets by category, play per day, and amounts not fully taken back.",
          steps: [
            "Press “Sync games” to copy the providers and games from the game system (the system also does it daily).",
            "Tick providers and press “Turn on selected” or “Turn off selected”, or use each provider's switch, and choose the tab members see it in.",
            "Add logos and icons one by one, or press “Upload several logos” and name each file after the provider's code, such as PGSOFT.png.",
            "Press a provider's “Bet limit” cell to set its limit: live casinos take one of the provider's limit groups; the sports products that support it (such as Sbobet, Saba Sport and Ufabet+) take amounts in baht. Leave it empty for the provider's default.",
          ],
          careful: [
            "Copy the callback URL into the game system's back office (the agent in use). If it is wrong, members can open games but can't bet.",
            "A provider turned off disappears for members, but rounds already in play still settle as usual.",
            "A provider whose games a sync cannot fetch is turned off by the system, marked “Off automatically”, and turned back on by the sync that gets them. A provider staff turned off is never turned on. When more than half fail at once, the system takes it for a connection problem and turns none off.",
            "A bet limit applies the next time a member opens a game; a game already open keeps its limit. An amount outside what the provider accepts stops members opening that provider's games, so open one of its games after every change.",
            "The AMB credit left shows on this page and on the overview. Always set the Telegram alert line: when the credit runs out, members can't play AMB's games. If it says AMB won't give the credit, add the server's IP shown to the agent's IP list in AMB's back office.",
          ],
        },
        {
          id: "games-transfer",
          href: "/transfer-games",
          title: "Pussy888 / 918Kiss",
          what: "Games played in their own apps, with credit kept apart from the main wallet. Members open an account and move money in and out themselves on the website. This page shows the connection, the agent credit, member accounts, today's moves, what members see on the website, the app download links, the moves to check, and play per day.",
          steps: [
            "Watch each game's agent credit: members can only move in as much as the agent holds. Top it up in the game's back office before it runs out.",
            "Turn the game on or off for the website, enter the Android and iPhone download links, then press “Save”. The website updates right away.",
            "Moves to check: the system asks the game again by itself. If one stays stuck, look up its order number in the game's back office and press “Moved” or “Not moved” as it really went, or press “Check with the games now”.",
            "Each member's page has a Pussy888 / 918Kiss box: “Open an account for the member”, “Show password”, “New password”, “Lock account”, or move money for the member with a reason and press “Move money”.",
            "Check a member against the game's own records: in the game's box on the member's page press “Check play” and pick the days (31 at most). “Play” lists every round with its bet, what it won and the credit before and after; “Credit in and out” lists every move the game recorded, matched with the website's money moves by order number.",
            "Set each game's “Alert when the agent credit is below”: the dashboard turns it red and an alert goes to Telegram (when Telegram is set up), as it does for moves the game hasn't confirmed for over 10 minutes",
            "Each game has its own report of money moves and play per day, under Game reports › “Pussy888 report” and “918Kiss report”, with search, filters and download",
          ],
          careful: [
            "Members withdraw from the main wallet only: credit in a game must be moved out first, and a member can't be closed while they still have credit in a game.",
            "Press “Not moved” only when the order isn't in the game's back office: money moved in goes back to the main wallet at once, and a wrong press pays the member twice.",
            "Play counts toward turnover, VIP and cashback only for games whose reports can be read (see each game's card).",
            "“Credit in and out” marks what doesn't match the website: “Not moved by this website” means someone added or took credit outside it (the agent's back office, say); “paid twice” or “never reached the main wallet” means the game made a move the website recorded as failed. Look into each one and correct the balance.",
            "Play and credit moves can only be checked for games whose reports can be read; the game's box says so when a game has none through its API.",
            "With the website switch off, members can't open accounts or move money in, but can still move leftover credit out.",
          ],
        },
        {
          id: "game-api",
          href: "/game-api",
          title: "Game API",
          what: "Public API links for the marketing team: provider and game names, picture links and order, with no sign-in. The page shows both links and the providers that are on, each with a copy button.",
          steps: [
            "Copy the “Game providers” link and send it to the marketing team.",
            "For one provider's games, copy the link in its row, or replace {id} in the link with the provider's id.",
          ],
          careful: [
            "Only providers that are on are listed, and changes made on the On-site game providers page show within a minute.",
            "Pictures you uploaded get a link only when the member site's address is set.",
          ],
        },
      ],
    },
    {
      id: "marketing",
      title: "Promotions & activities (settings)",
      pages: [
        {
          id: "promotions",
          href: "/promotions",
          title: "Promotions & vouchers",
          what: "Create deposit bonus promotions, including ones for certain hours (happy hour), birthdays and deposit streaks, and credit vouchers.",
          steps: [
            "Promotions: set the name, bonus %, maximum bonus, minimum deposit, turnover, and whether it can be claimed only once per account. Members pick a promotion when they create a deposit. Put a number of days in the field for members who haven't deposited, to make a welcome-back offer: the member site's home page invites the members who qualify by itself.",
            "Special conditions: tick “Only at certain hours (happy hour)” and set the times, or choose a “Birthday promotion” (the day, the week or the month), or put days in “Deposit streak”: 7 = deposit 6 days in a row and the 7th takes the bonus.",
            "Vouchers: set the code, the value, how many times it can be used, and when it expires.",
          ],
          careful: [
            "A promotion's turnover is (deposit + bonus) × the multiple. For example, deposit 1,000 with a 500 bonus and 3× turnover: the member must wager 4,500 before withdrawing.",
            "A birthday promotion is taken once a year, and only with the birthday entered at least 30 days ahead, so nobody types a birthday to claim at once.",
          ],
        },
        {
          id: "activities",
          href: "/activities",
          title: "Point activities",
          what: "Settings for the welcome missions for new members (add a bank account → first deposit → first game, then credit once), the lucky wheel, daily check-in, the point shop, daily missions and VIP levels. Each activity has its own on/off switch and save button. The figures are on Overview › Point activities summary.",
          careful: [
            "Every save asks you to confirm, and is recorded in the Activity log.",
            "Credit won from activities must meet its turnover before it can be withdrawn.",
            "The welcome reward is claimed once per member. Always set a minimum first deposit and a turnover, so nobody signs up several accounts to collect it.",
          ],
        },
        {
          id: "tournament-settings",
          href: "/tournament",
          title: "Tournament",
          what: "Set the prize for each place, the minimum weekly wagers to place, and the turnover on prizes. Settling and paying prizes is done on Overview › Tournament summary.",
        },
        { id: "banners", href: "/banners", title: "Home banners", what: "The slides at the top of the member site's home page, in the order of this list." },
        {
          id: "ticker",
          href: "/ticker",
          title: "Ticker",
          what: "The strip that scrolls under the home-page banners. It shows real activity by itself with phone numbers masked, and you can add the team's own announcements.",
        },
        {
          id: "push",
          href: "/push",
          title: "Notify members",
          what: "Messages that pop up on the phones of members who turned notifications on. The system sends them when money comes in, a withdrawal is paid, or a request is turned down, and the team can send news to everyone or to a group: no deposit in a while, signed up but never deposited, near the next VIP level, points enough for the shop, birthday this month, and welcome missions not finished.",
          steps: [
            "Write the Thai heading and message (other languages are optional), choose the page a tap opens, and who it goes to.",
            "Check the phone preview and how many members it reaches, then press “Send notification”. Progress shows in the list below.",
          ],
          careful: ["Send only what's useful to members: those who get too many turn notifications off."],
        },
        {
          id: "campaigns",
          href: "/campaigns",
          title: "Campaign links",
          what: "Links to put in each advert. Clicks are counted, and members who sign up through a link are followed: how many added a bank account, made a first deposit and deposited again, and how much they deposited, per channel (Facebook, TikTok, LINE and more), beside the members who came without one: which adverts bring members who really deposit.",
          steps: [
            "Press “New link”, name the campaign, choose its channel, and type a link code or keep the one suggested.",
            "Press “Copy” and put the link in the advert: one link per advert, so their results can be compared.",
            "Pick the dates at the top to see the members who signed up then; the chart puts the channels with the most first deposits first.",
          ],
          careful: [
            "A visitor who follows a link is remembered for 30 days; after several links, the last one followed counts.",
            "A link's code cannot change once made. To stop one, press “Put away”: the link stops counting, but the members it brought still count for it.",
          ],
        },
      ],
    },
    {
      id: "banking",
      title: "Banks & payments",
      pages: [
        {
          id: "banks",
          href: "/banks",
          title: "Site bank accounts",
          what: "The site's accounts for receiving deposits and paying withdrawals. When a member starts a deposit they get the first deposit account in the list that is in use, within its hours, open to their group, and not yet at today's cap; the “Which account members get now” box shows which account each group gets. Balances move by themselves when a deposit is approved and when a withdrawal is recorded as paid.",
          steps: [
            "Compare the balances with the banking apps regularly.",
            "If a balance needs correcting (a bank fee, or moving money to the withdrawal account), press “Adjust” and always give a reason.",
            "To match deposits automatically from LINE: edit an SCB or KBank deposit account and choose the bank's LINE account saved on Connect LINE.",
            "The “Automatic credit” switch under an account bound to LINE: turn it off when staff should check before credit is added. Notices are still read and wait on the LINE money-in page.",
            "Put accounts in order with the arrows on each card: accounts are tried in this order.",
            "Press “Edit” on a deposit account to set who sees it: the groups (new members, VIP, regular depositors, everyone else), the hours it is shown, and a daily cap on deposits. Once today's deposits reach the cap, the account stops being shown until midnight and the next one takes over.",
            "“Member groups” sets who is in which group; the “Switch accounts at the daily cap” switch turns switching on or off for every account.",
            "A group marked in red has no account: its members can't deposit by bank transfer until you open an account to it, or widen an account's hours or cap.",
          ],
        },
        {
          id: "bank-list",
          href: "/bank-list",
          title: "Banks members can pick",
          what: "The banks members can choose when they add their account, and their order on the site. Members who already added an account keep using it even if that bank is turned off.",
        },
        {
          id: "payments",
          href: "/payments",
          title: "Payment gateways",
          what: "Lets members deposit by QR with the credit going in by itself, and pays withdrawals through the provider. You can add several providers; members see the first active one.",
          steps: [
            "Press “Add payment gateway” and enter the keys from the provider (once saved they are never shown again).",
            "Start in test mode with the phone numbers of the members allowed to test, and make a real test deposit from one of them.",
            "Put the callback links into the provider's back office, then press “Test connection”.",
            "When the tests pass, switch to live mode.",
          ],
          careful: ["Live mode takes real money, and every member sees it once it is active."],
        },
      ],
    },
    {
      id: "system",
      title: "Settings",
      pages: [
        {
          id: "settings",
          href: "/settings",
          title: "Site settings",
          what: "Contact channels, whether sign-ups are open, minimum and maximum deposits and withdrawals, the cashback rate, referral commission, and the credit guard.",
          steps: [
            "Credit guard (bottom of the page): tick “Credit guard on”, enter in baht the line a customer's credit must fall under to be free, and choose which credit puts a customer under a condition: deposit promotion bonuses and coupons, claimed cashback, activities.",
            "While a customer is under a condition, deposits (automatic or approved by staff), credit added by staff, VIP bonuses and tournament prizes wait as “Held credit” on their home page, and they top it up themselves once their credit is under the line. Claiming cashback or referral earnings, coupons, the wheel, the point shop and the welcome reward wait until they are free.",
            "Tick “Turnover done also frees the member” to free customers who finish a promotion's or an activity's turnover without waiting for their credit to fall under the line.",
          ],
          careful: [
            "Freed by falling under the line, the turnover left is cleared. Credit in Pussy888 / 918Kiss counts too; while a game's credit can't be read, the customer stays under the condition.",
            "Once the credit guard is off, customers with held credit can top it up at once; nothing is lost.",
          ],
        },
        {
          id: "popup",
          href: "/popup",
          title: "Announcement popup",
          what: "A popup members see when they sign in, and each time they open the site while signed in. It holds up to 5 announcements, each a picture, words or both, with a button to the page you choose.",
          steps: [
            "Press “Add announcement” and add a picture (portrait 4:5 works best) or a title and message. Add a link if you want a button, such as /promotions.",
            "Check the preview on the right, then turn on “Show the popup to members”. Turn it off to stop showing everything without deleting announcements.",
          ],
          careful: ["Members can tick “Don't show again today”. When you edit or add an announcement, they see it again even if they ticked it."],
        },
        {
          id: "branding",
          href: "/branding",
          title: "Name, logo and meta",
          what: "The site name, meta text, the text at the foot of the home page that helps with SEO, logo, icon, and the picture shown when a link is shared. Fields left empty keep the system's defaults.",
        },
        {
          id: "theme",
          href: "/theme",
          title: "Colour theme",
          what: "Choose the member site's main theme from 16 that look clearly apart, each with its own colours and moving light (twinkling stars, northern lights, silver ripples, rising lanterns and more). The painted icons and pictures take the theme's colour by themselves, and Christmas and the New Year, each in two looks, show by themselves on their dates; the back office takes the theme's colours too.",
          steps: [
            "Holiday themes (at the top of the page): turn on “Show automatically”, pick the days from and to, press “Choose this look” on the look you want, then press “Save holiday dates”. Set it once and it comes round every year.",
            "Main theme: look at each theme's preview and its light, then press the theme you want and confirm.",
            "The member site follows at once, within about a minute at most; members with the page open see it when they load it again.",
          ],
          careful: [
            "During a holiday the look chosen for it shows instead of the main theme, and the main theme returns by itself when it ends: nothing to switch back.",
            "A holiday's switch, days and look take effect only when you press “Save holiday dates”; until then the page says “Not saved yet”.",
            "Gold, white and skin tones in the pictures stay the same in every theme; the moving light stops by itself for members who reduce motion.",
            "The emoji on the home slides and the pictures you upload (banners, popups, logos) keep their colours. After changing the theme, check they still suit it.",
          ],
        },
        {
          id: "telegram",
          href: "/telegram",
          title: "Telegram alerts",
          what: "Sends messages to the team's Telegram groups: deposits matched from LINE, money to check, a Pussy888 / 918Kiss agent's credit below the line you set, and money moves the game hasn't confirmed for over 10 minutes.",
          steps: [
            "Make a bot with @BotFather and paste its token into “Bot token”.",
            "Add the bot to your Telegram groups, then enter “Chat ID for deposits” and “Chat ID for alerts” (leave the alerts chat empty to use one group for both).",
            "Turn on “Send messages to Telegram”, press “Save”, then “Send a test” to check the messages arrive.",
          ],
          careful: [
            "The low agent credit line is set per game on the Pussy888 / 918Kiss page.",
            "If messages are stuck in the queue, press “Send the failed ones again”.",
          ],
        },
        {
          id: "chats-page",
          href: "/chats",
          title: "LINE messages",
          what: "Messages customers sent on LINE (only the contacts chosen for saving on Connect LINE). Search by name and press a chat to read it. Reply to customers in the LINE app as usual.",
        },
        {
          id: "line",
          href: "/line",
          title: "Connect LINE (owner)",
          what: "Connects the team's LINE account and chooses which contacts' chats are saved: the banks' LINE accounts (used to match money coming in) and customers (shown in LINE messages).",
        },
      ],
    },
    {
      id: "team",
      title: "Staff",
      pages: [
        {
          id: "staff",
          href: "/staff",
          title: "Staff & permissions",
          what: "Add staff, set roles and permissions, suspend accounts, and see who has 2-step sign-in and when they last signed in.",
          steps: [
            "Press “Add staff” and set a username and temporary password. The new staff member must change it on first sign-in.",
            "Give each role only the permissions its work needs.",
          ],
          careful: ["When someone leaves, suspend their account at once."],
        },
        {
          id: "audit",
          href: "/audit",
          title: "Activity log",
          what: "Every staff action that touches money or settings, newest first. Use it to check who did what, and when.",
        },
      ],
    },
    {
      id: "account",
      title: "Your account",
      pages: [
        { id: "profile", href: "/profile", title: "Profile", what: "Your account details, and the picture shown at the top right." },
        {
          id: "security",
          href: "/security",
          title: "Account security",
          what: "Change your password (at least 6 characters, with both letters and numbers) and turn on 2-step sign-in.",
        },
      ],
    },
  ],

  faq: {
    id: "faq",
    title: "Common questions",
    items: [
      {
        q: "A member says they transferred, but the credit hasn't arrived",
        a: "Open Deposits and search by name, phone or deposit number: the row shows its status and what really came in. If it isn't there, look in the “Money in without a deposit” tab for money of that amount. Ask the member for the slip and compare it with the banking app: the amount must match to the satang, and it must come from the account the member added.",
      },
      {
        q: "A member withdrew but hasn't received the money",
        a: "Open Withdrawals and search by name, phone or withdrawal number: the row shows its status and how it was paid. If it went through a payment gateway, check the provider's reference; if it was paid by hand, look at the attached slip. If the money really didn't go out, tell your supervisor.",
      },
      {
        q: "A member can't withdraw: they are told to wager more first",
        a: "Open the member and look at “Turnover still required”. Turnover comes from bonuses or prizes they took (a promotion counts deposit + bonus). Bets count against it the moment they are placed.",
      },
      {
        q: "A member can't open a game",
        a: "Look at Game providers: the provider must be on and the connection must say the API is connected. A suspended or blocked member is not let into games.",
      },
      {
        q: "Playing doesn't change the balance, or bets are refused",
        a: "The balance changes when the game system calls back the member site. Check that the game system's back office has the callback URL the Game providers page shows, and the same agent's signature key. Don't adjust the member's balance yourself.",
      },
      {
        q: "A member forgot their password",
        a: "Open the member and press “Set password” to set a new site password.",
      },
      {
        q: "I adjusted a balance by mistake",
        a: "Adjust back with the opposite entry and a reason saying which entry it corrects. Every adjustment is recorded.",
      },
      {
        q: "A member asks where to see their deposits, withdrawals, moves and rewards",
        a: "On the member site: Deposit-Withdraw, then the History tab, or their profile picture, then a history. There are four: deposits, withdrawals, game moves (Pussy888 / 918Kiss), and promotions & activities. Members can search by reference or amount, filter by status or time range, and turn pages; tapping an entry shows its details and lets them copy its reference for an admin.",
      },
      {
        q: "A member sends a reference to check",
        a: "Open “Look up a reference”, paste the whole number and press “Search”: you see whose entry it is, the amount and where it stands. Answer the member from that.",
      },
      { q: "I can't see some menus", a: "Your role doesn't have the permission yet. Ask the owner or the person who manages staff." },
    ],
  },
};
