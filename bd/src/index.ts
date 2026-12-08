import { app, prisma } from "./app.js";
const port = Number(process.env.PORT || 4000);
const host =
  process.env.HOST ||
  (process.env.NODE_ENV === "production" ? "127.0.0.1" : "0.0.0.0");
const server = app.listen(port, host, () =>
  console.log(`Blog API listening on http://${host}:${port}`),
);
async function shutdown() {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
