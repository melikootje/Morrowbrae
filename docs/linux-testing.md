# Testing on Linux

The server runs natively on Linux. The ArcaneMP client is supported on Linux through Proton
(since ArcaneMP 1.10.0, per arcane.mp's FAQ), but ArcaneMP publishes no Linux setup steps. Steps
marked **unverified** below are the usual way to run a Windows helper program beside a Proton game;
check them against ArcaneMP's Discord before relying on them.

## 1. Run the server on your Linux PC

Needs glibc 2.38 or newer (Ubuntu 24.04+, Debian 13+, Fedora 39+). Check with `ldd --version`.

**Option A, release ZIP.** Use the `server-linux/` folder from the same release ZIP as your client:

```sh
cd ~/arcanemp-server            # copy of server-linux/ from the release
chmod +x ArcaneMPServer crashpad_handler
cp -r ~/Morrowbrae/resources/morrowbrae-proto ~/Morrowbrae/resources/morrowbrae-rp resources/
./ArcaneMPServer                # first start writes server.json; stop it, edit, start again
```

If it says `libnode.so.141: cannot open shared object file`, start it with
`LD_LIBRARY_PATH=$PWD ./ArcaneMPServer`.

**Option B, Docker.** ArcaneMP publishes `ghcr.io/arcane-mp/arcanemp-server:<version>`. There is no
`latest` tag; use the exact version your client runs. Mount our `resources/` folder into the
container as described in ArcaneMP's Docker guide.

Keep `server.json` private (`"password"` set, `"server-token"` empty so it stays unlisted).

## 2. Run the client through Proton

1. Make sure Hogwarts Legacy starts normally from Steam on this PC (ProtonDB rates it Gold).
2. Extract the ArcaneMP client ZIP to a permanent folder, for example `~/Games/ArcaneMP/`.
   Download it yourself from ArcaneMP's official release channel; never use a copy someone re-uploaded.
3. Start `ArcaneMPLauncher.exe` inside the game's own Proton prefix, so it can find the Steam
   copy of the game. **Unverified**, using protontricks (app id 990080):

   ```sh
   protontricks-launch --appid 990080 ~/Games/ArcaneMP/ArcaneMPLauncher.exe
   # Flatpak Steam:
   flatpak run --command=protontricks-launch com.github.Matoking.protontricks --appid 990080 ~/Games/ArcaneMP/ArcaneMPLauncher.exe
   ```

   The alternative is adding the launcher to Steam as a non-Steam game and forcing the same Proton
   version as Hogwarts Legacy. Ask on ArcaneMP's Discord which method they test.
4. In the launcher: **Play**, then connect to `127.0.0.1` (or `127.0.0.1:<port>` if you changed it).
   `arcanemp://` links may not open on Linux; type the address instead.
5. Client log: `logs/ArcaneMP.log` beside `ArcaneMPLauncher.exe`.

## 3. Getting a second player for the two-player test

One PC cannot run two copies of the game, so the M1 test needs a second person.

- Simplest for a private group: both join the same private VPN (Tailscale or ZeroTier) and the
  friend connects to your VPN address. No ports opened to the internet.
- Otherwise forward port 27015 over **both UDP and TCP** to your PC, and allow it in the firewall
  (`sudo ufw allow 27015/udp && sudo ufw allow 27015/tcp`). Set a server password first.
- The friend can be on Windows or Linux. Both must use the same ArcaneMP release as the server.

## 4. What to record

For each test: date, ArcaneMP release, Proton version, distro, whether Steam is native or Flatpak,
pass or fail, and anything odd (web views not drawing, chat box not opening, crashes). Linux-specific
failures go to ArcaneMP's Discord with the client log, after removing addresses and passwords.
