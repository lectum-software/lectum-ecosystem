import "@/config/dotenv";
import db from "@/modules/muse-capture/database";
import { purgeContactSnapshots, setContactControl } from "@/modules/muse-capture/retention";

async function main() {
  const [command, arg, ...rest] = process.argv.slice(2);
  if (rest.length) throw new Error("invalid_arguments");
  if (command === "purge" && (!arg || arg === "--apply"))
    return purgeContactSnapshots(db, arg === "--apply");
  if (command === "off" && !arg) return setContactControl(db, null);
  if (command === "on" && arg) return setContactControl(db, new Date(arg));
  throw new Error("invalid_arguments");
}
void main()
  .then((r) => console.log(JSON.stringify(r)))
  .catch(() => {
    console.error(JSON.stringify({ code: "contact_operation_failed" }));
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
