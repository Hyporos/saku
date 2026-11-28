# Backups

Last updated: 2026-11-28

Decision 26 (split from [deploy.md](deploy.md)). What the repo can say about where the database lives: nothing certain. `MONGO_URI` is a secret and is never read by agents, and this doc does not know the provider. Look at the start of your own `MONGO_URI` (on your PC only, never in a chat): `mongodb+srv://` is the form Atlas gives; if so, the steps below fit. Anything else, only the mongodump part applies.

**What Atlas backs up** (MongoDB's [backup page](https://www.mongodb.com/docs/atlas/backup-restore-cluster/), read 2026-11-28):

- Free (M0): no scheduled backup. An optional, billed "Free Cluster Backup" exists only as a private preview and may not be offered to you.
- Flex: automatic daily snapshots, each kept up to eight days. That is short, so the weekly dump below is still worth keeping.
- Dedicated (M10 and up): Cloud Backup with a policy you set.
- `mongodump` run outside Atlas is not scheduled, stored or kept by Atlas: you do all of that.

The roster dumps (`apps/bot/backups/`) are pruned to the last 10 by the bot (built, decision 26); they are copies of the culvert rows only, on the bot's host, so they are not a database backup.

## A weekly dump on your PC

Not confirmed: Atlas's network rules for your PC (Atlas normally needs your PC's IP on its access list: Atlas, Network Access, Add IP Address) and the exact menus of Windows Task Scheduler; check both when you set it up.

1. Install the MongoDB Database Tools on the PC (mongodump and mongorestore are a separate download from MongoDB's site).
2. Put the connection string in a user environment variable named `MONGO_URI_BACKUP` on the PC (never in a file in the repo, never in a chat).
3. Make a folder for the dumps (for example `D:\saku-backups`) and a small script outside the repo that runs:
   `mongodump --uri="$env:MONGO_URI_BACKUP" --archive="D:\saku-backups\saku-$(Get-Date -Format yyyy-MM-dd).archive" --gzip`
   (`--uri`, `--archive` and `--gzip` are from MongoDB's mongodump page; it dumps every database in the connection string's cluster unless you add `--db=<name>`.)
4. Schedule the script weekly with Windows Task Scheduler (Create Basic Task, Weekly). Delete old archives yourself now and then; nothing prunes that folder.

## Restore, and the first test

A restore into the live database overwrites it: do the test below first, and only restore live deliberately.

1. Test restore into a database whose name ends in `-test`, so the live one is untouched. With `<db>` as your live database's name (the name in the dump, shown when mongodump runs):
   `mongorestore --uri="$env:MONGO_URI_BACKUP" --archive="D:\saku-backups\<file>.archive" --gzip --nsInclude="<db>.*" --nsFrom="<db>.*" --nsTo="<db>-test.*"`
   (`--archive`, `--gzip`, `--nsInclude`, `--nsFrom` and `--nsTo` are from MongoDB's mongorestore page; I did not see this exact combination run, so read the first lines of its output and check the collection counts in the `-test` database.)
2. Point `MONGO_URI` for the database tests at that `-test` database if you want ([reminders.md](reminders.md#reminders), the database tests item, explains).
3. Real restore: the same command without `--nsFrom`/`--nsTo`, only after checking the test.

