// Signs the server update files so the office server only runs updates YOU approved.  (9 Dec 2026, audit P0-2)
//   node server/sign-release.mjs keygen   -> makes your private key (keep it OFF GitHub) and prints the public key
//   node server/sign-release.mjs sign     -> run before every server release: writes manifest.json + manifest.sig
//   node server/sign-release.mjs verify   -> checks the files against manifest.sig using the public key in .env/UPDATE_PUBKEY or arg
// The private key file path: env RUGS_SIGN_KEY, or %USERPROFILE%\rugs-update-private.pem
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, "local-server");
const keyFile = process.env.RUGS_SIGN_KEY || path.join(os.homedir(), "rugs-update-private.pem");
const src = fs.readFileSync(path.join(dir, "server.mjs"), "utf8");
const list = JSON.parse((src.match(/const UPD_FILES = (\[[^\]]*\])/) || [])[1] || "null");
if (!list) { console.error("Could not find UPD_FILES in server.mjs"); process.exit(1); }
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const cmd = process.argv[2];
if (cmd === "keygen") {
  if (fs.existsSync(keyFile)) { console.error("A key already exists at " + keyFile + " - not replacing it."); process.exit(1); }
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  fs.writeFileSync(keyFile, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  console.log("Private key saved to: " + keyFile + "\nKEEP IT SECRET and make a backup copy somewhere safe. Never put it in the Workspace folder.\n");
  console.log("Put this line in the server's .env file, then restart the server:\nUPDATE_PUBKEY=" + publicKey.export({ type: "spki", format: "der" }).toString("base64"));
} else if (cmd === "sign") {
  if (!fs.existsSync(keyFile)) { console.error("No private key at " + keyFile + ". Run keygen first."); process.exit(1); }
  const version = fs.readFileSync(path.join(dir, "version.txt"), "utf8").trim();
  const files = {};
  for (const f of list) files[f] = sha(fs.readFileSync(path.join(dir, f)));
  const man = Buffer.from(JSON.stringify({ version, files }, null, 1));
  const sig = crypto.sign(null, man, crypto.createPrivateKey(fs.readFileSync(keyFile)));
  fs.writeFileSync(path.join(dir, "manifest.json"), man);
  fs.writeFileSync(path.join(dir, "manifest.sig"), sig.toString("base64"));
  console.log("Signed version " + version + " (" + list.length + " files). Now the usual push can go out.");
} else if (cmd === "verify") {
  const pub = process.argv[3] || process.env.UPDATE_PUBKEY;
  const man = fs.readFileSync(path.join(dir, "manifest.json")), sig = Buffer.from(fs.readFileSync(path.join(dir, "manifest.sig"), "utf8").trim(), "base64");
  const ok = crypto.verify(null, man, crypto.createPublicKey({ key: Buffer.from(pub, "base64"), format: "der", type: "spki" }), sig);
  const m = JSON.parse(man);
  const bad = list.filter((f) => sha(fs.readFileSync(path.join(dir, f))) !== m.files[f]);
  console.log(ok && !bad.length && m.version === fs.readFileSync(path.join(dir, "version.txt"), "utf8").trim() ? "OK - signature and files match" : "NOT OK " + (ok ? "files changed since signing: " + bad.join(", ") : "bad signature"));
} else { console.log("Use: keygen | sign | verify"); }
