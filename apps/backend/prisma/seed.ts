import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const prisma = new PrismaClient();

const TEAMS = [
  {
    name: "Mumbai Mavericks",
    shortName: "MUM",
    primaryColor: "#0ea5e9",
    accentColor: "#0c4a6e",
    logoText: "MM",
    players: [
      { name: "Rohan Verma", shortName: "R. Verma", role: "BATTER", battingOrder: 1, isCaptain: true },
      { name: "Aarav Kulkarni", shortName: "A. Kulkarni", role: "WICKETKEEPER", battingOrder: 2 },
      { name: "Suryadev Nair", shortName: "S. Nair", role: "BATTER", battingOrder: 3 },
      { name: "Karan Deshmukh", shortName: "K. Deshmukh", role: "ALL_ROUNDER", battingOrder: 4, bowlingStyle: "Right-arm medium" },
      { name: "Ishaan Mehta", shortName: "I. Mehta", role: "BATTER", battingOrder: 5 },
      { name: "Devansh Patel", shortName: "D. Patel", role: "ALL_ROUNDER", battingOrder: 6, bowlingStyle: "Right-arm fast-medium" },
      { name: "Pranav Joshi", shortName: "P. Joshi", role: "ALL_ROUNDER", battingOrder: 7, bowlingStyle: "Slow left-arm orthodox" },
      { name: "Arjun Rathore", shortName: "A. Rathore", role: "BOWLER", battingOrder: 8, bowlingStyle: "Right-arm fast" },
      { name: "Vikram Bhatia", shortName: "V. Bhatia", role: "BOWLER", battingOrder: 9, bowlingStyle: "Leg-break googly" },
      { name: "Nikhil Sawant", shortName: "N. Sawant", role: "BOWLER", battingOrder: 10, bowlingStyle: "Left-arm fast-medium" },
      { name: "Siddharth Rao", shortName: "S. Rao", role: "BOWLER", battingOrder: 11, bowlingStyle: "Right-arm off-break" },
    ],
  },
  {
    name: "Bengaluru Blazers",
    shortName: "BLR",
    primaryColor: "#10b981",
    accentColor: "#064e3b",
    logoText: "BB",
    players: [
      { name: "Viraj Sharma", shortName: "V. Sharma", role: "BATTER", battingOrder: 1, isCaptain: true },
      { name: "Kabir Menon", shortName: "K. Menon", role: "BATTER", battingOrder: 2 },
      { name: "Rehan Siddiqui", shortName: "R. Siddiqui", role: "WICKETKEEPER", battingOrder: 3 },
      { name: "Aditya Hegde", shortName: "A. Hegde", role: "ALL_ROUNDER", battingOrder: 4, bowlingStyle: "Right-arm off-break" },
      { name: "Tanmay Iyer", shortName: "T. Iyer", role: "BATTER", battingOrder: 5 },
      { name: "Yashwant Gowda", shortName: "Y. Gowda", role: "ALL_ROUNDER", battingOrder: 6, bowlingStyle: "Right-arm medium-fast" },
      { name: "Manav Shetty", shortName: "M. Shetty", role: "ALL_ROUNDER", battingOrder: 7, bowlingStyle: "Left-arm spin" },
      { name: "Raghavendra K", shortName: "R. Kumar", role: "BOWLER", battingOrder: 8, bowlingStyle: "Right-arm fast" },
      { name: "Harshvardhan S", shortName: "H. Singh", role: "BOWLER", battingOrder: 9, bowlingStyle: "Right-arm leg-spin" },
      { name: "Deepak Reddy", shortName: "D. Reddy", role: "BOWLER", battingOrder: 10, bowlingStyle: "Left-arm fast" },
      { name: "Sameer Khan", shortName: "S. Khan", role: "BOWLER", battingOrder: 11, bowlingStyle: "Right-arm medium" },
    ],
  },
  {
    name: "Chennai Chargers",
    shortName: "CHE",
    primaryColor: "#f59e0b",
    accentColor: "#78350f",
    logoText: "CC",
    players: [
      { name: "Karthik Subramanian", shortName: "K. Subramanian", role: "WICKETKEEPER", battingOrder: 1, isCaptain: true },
      { name: "Rishi Krishnan", shortName: "R. Krishnan", role: "BATTER", battingOrder: 2 },
      { name: "Anirudh Balaji", shortName: "A. Balaji", role: "BATTER", battingOrder: 3 },
      { name: "Varun Sundaram", shortName: "V. Sundaram", role: "ALL_ROUNDER", battingOrder: 4, bowlingStyle: "Right-arm off-break" },
      { name: "Prashanth Natarajan", shortName: "P. Natarajan", role: "BATTER", battingOrder: 5 },
      { name: "Gautam Venkat", shortName: "G. Venkat", role: "ALL_ROUNDER", battingOrder: 6, bowlingStyle: "Right-arm medium" },
      { name: "Harish Mohan", shortName: "H. Mohan", role: "ALL_ROUNDER", battingOrder: 7, bowlingStyle: "Left-arm orthodox" },
      { name: "Suresh Chandran", shortName: "S. Chandran", role: "BOWLER", battingOrder: 8, bowlingStyle: "Right-arm fast-medium" },
      { name: "Vignesh Raj", shortName: "V. Raj", role: "BOWLER", battingOrder: 9, bowlingStyle: "Leg-break" },
      { name: "Ashwin Narayan", shortName: "A. Narayan", role: "BOWLER", battingOrder: 10, bowlingStyle: "Right-arm fast" },
      { name: "Madhav Iyer", shortName: "M. Iyer", role: "BOWLER", battingOrder: 11, bowlingStyle: "Left-arm medium" },
    ],
  },
  {
    name: "Delhi Titans",
    shortName: "DEL",
    primaryColor: "#6366f1",
    accentColor: "#312e81",
    logoText: "DT",
    players: [
      { name: "Shreyas Malhotra", shortName: "S. Malhotra", role: "BATTER", battingOrder: 1, isCaptain: true },
      { name: "Abhishek Kapoor", shortName: "A. Kapoor", role: "BATTER", battingOrder: 2 },
      { name: "Kunal Arora", shortName: "K. Arora", role: "WICKETKEEPER", battingOrder: 3 },
      { name: "Dhruv Chauhan", shortName: "D. Chauhan", role: "ALL_ROUNDER", battingOrder: 4, bowlingStyle: "Right-arm medium" },
      { name: "Ritvik Gupta", shortName: "R. Gupta", role: "BATTER", battingOrder: 5 },
      { name: "Aryan Bhardwaj", shortName: "A. Bhardwaj", role: "ALL_ROUNDER", battingOrder: 6, bowlingStyle: "Left-arm orthodox" },
      { name: "Mohit Saini", shortName: "M. Saini", role: "ALL_ROUNDER", battingOrder: 7, bowlingStyle: "Right-arm fast-medium" },
      { name: "Tushar Khanna", shortName: "T. Khanna", role: "BOWLER", battingOrder: 8, bowlingStyle: "Right-arm fast" },
      { name: "Naveen Yadav", shortName: "N. Yadav", role: "BOWLER", battingOrder: 9, bowlingStyle: "Left-arm wrist-spin" },
      { name: "Piyush Saxena", shortName: "P. Saxena", role: "BOWLER", battingOrder: 10, bowlingStyle: "Right-arm leg-break" },
      { name: "Lakshay Tomar", shortName: "L. Tomar", role: "BOWLER", battingOrder: 11, bowlingStyle: "Left-arm fast" },
    ],
  },
];

async function seed() {
  console.log("Seeding Krikbuzz Live database...");

  // 1. Seed teams & players
  const teamMap = new Map<string, { id: string; players: Array<{ id: string; role: string }> }>();

  for (const t of TEAMS) {
    const team = await prisma.team.upsert({
      where: { shortName: t.shortName },
      create: {
        name: t.name,
        shortName: t.shortName,
        primaryColor: t.primaryColor,
        accentColor: t.accentColor,
        logoText: t.logoText,
      },
      update: {
        primaryColor: t.primaryColor,
        accentColor: t.accentColor,
        logoText: t.logoText,
      },
    });

    const players: Array<{ id: string; role: string }> = [];
    for (const p of t.players) {
      const player = await prisma.player.upsert({
        where: { teamId_name: { teamId: team.id, name: p.name } },
        create: {
          teamId: team.id,
          name: p.name,
          shortName: p.shortName,
          role: p.role,
          battingOrder: p.battingOrder,
          bowlingStyle: p.bowlingStyle ?? null,
          isCaptain: Boolean(p.isCaptain),
        },
        update: {
          shortName: p.shortName,
          role: p.role,
          battingOrder: p.battingOrder,
          isCaptain: Boolean(p.isCaptain),
        },
      });
      players.push({ id: player.id, role: player.role });
    }
    teamMap.set(t.shortName, { id: team.id, players });
  }

  const mum = teamMap.get("MUM")!;
  const blr = teamMap.get("BLR")!;
  const che = teamMap.get("CHE")!;
  const del = teamMap.get("DEL")!;

  // 2. Seed always-live 'demo' match
  const existingDemo = await prisma.match.findUnique({ where: { id: "demo" } });
  if (!existingDemo) {
    const blrBowlers = blr.players.filter((p) => p.role === "BOWLER" || p.role === "ALL_ROUNDER");
    await prisma.match.create({
      data: {
        id: "demo",
        slug: "demo-mum-vs-blr",
        title: "Mumbai Mavericks vs Bengaluru Blazers",
        series: "Krikbuzz Live Showcase Cup 2026",
        venue: "Wankhede Stadium, Mumbai",
        format: "T20",
        totalOvers: 6, // Crisp 6-over showcase cycle so fans see full innings, chases, and new cycles live!
        status: "LIVE",
        homeTeamId: mum.id,
        awayTeamId: blr.id,
        tossWinnerId: mum.id,
        tossDecision: "BAT",
        currentInnings: 1,
        isDemo: true,
        cycleNumber: 1,
        startedAt: new Date(),
        innings: {
          create: {
            inningsNumber: 1,
            battingTeamId: mum.id,
            bowlingTeamId: blr.id,
            status: "LIVE",
            strikerId: mum.players[0].id,
            nonStrikerId: mum.players[1].id,
            currentBowlerId: blrBowlers[0]?.id ?? blr.players[0].id,
            startedAt: new Date(),
          },
        },
        chatRoom: {
          create: {
            name: "MUM vs BLR Live Fan Zone",
          },
        },
      },
    });
    console.log("Created always-live 'demo' match (MUM vs BLR).");
  }

  // 3. Seed secondary match (CHE vs DEL) scheduled for variety
  await prisma.match.upsert({
    where: { id: "che-vs-del" },
    create: {
      id: "che-vs-del",
      slug: "che-vs-del-classic",
      title: "Chennai Chargers vs Delhi Titans",
      series: "Krikbuzz Premier Series 2026",
      venue: "MA Chidambaram Stadium, Chennai",
      format: "T20",
      totalOvers: 20,
      status: "SCHEDULED",
      homeTeamId: che.id,
      awayTeamId: del.id,
      tossWinnerId: che.id,
      tossDecision: "BOWL",
      currentInnings: 1,
      isDemo: false,
      innings: {
        create: {
          inningsNumber: 1,
          battingTeamId: del.id,
          bowlingTeamId: che.id,
          status: "NOT_STARTED",
          strikerId: del.players[0].id,
          nonStrikerId: del.players[1].id,
          currentBowlerId: che.players[7].id,
        },
      },
      chatRoom: {
        create: {
          name: "CHE vs DEL Fan Zone",
        },
      },
    },
    update: {},
  });

  // 4. Seed Demo Fan account for evaluators
  const fanEmail = (process.env.DEMO_FAN_EMAIL || "fan@krikbuzz.live").toLowerCase();
  const fanPassword = process.env.DEMO_FAN_PASSWORD || "KrikbuzzFan!2026";
  const fanName = process.env.DEMO_FAN_NAME || "Demo Fan";
  const fanHash = await bcrypt.hash(fanPassword, 10);

  const fanUser = await prisma.user.upsert({
    where: { email: fanEmail },
    create: {
      email: fanEmail,
      name: fanName,
      passwordHash: fanHash,
      role: "fan",
    },
    update: {},
  });

  await prisma.userStatistics.upsert({
    where: { userId: fanUser.id },
    create: { userId: fanUser.id },
    update: {},
  });

  // 5. Optionally bootstrap Admin account ONLY when ADMIN_EMAIL and ADMIN_PASSWORD are provided via env
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = (process.env.ADMIN_PASSWORD || "").trim();
  if (adminEmail && adminPassword) {
    const adminHash = await bcrypt.hash(adminPassword, 10);
    const adminUser = await prisma.user.upsert({
      where: { email: adminEmail },
      create: {
        email: adminEmail,
        name: process.env.ADMIN_NAME || "Match Admin",
        passwordHash: adminHash,
        role: "admin",
      },
      update: { role: "admin" },
    });
    await prisma.userStatistics.upsert({
      where: { userId: adminUser.id },
      create: { userId: adminUser.id },
      update: {},
    });
    console.log(`Bootstrapped admin account: ${adminEmail}`);
  }

  console.log("Seed complete!");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
