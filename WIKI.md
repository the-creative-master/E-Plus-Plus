# E++ 1.5 Wiki

An approachable guide to E++, from your first line to games, animated drawings and shared projects. For exact syntax and diagnostic codes, see [LANGUAGE.md](LANGUAGE.md).

## Contents

- [What is E++?](#what-is-e)
- [Start and find your way around](#start-and-find-your-way-around)
- [Tutorial: output and maths](#tutorial-output-and-maths)
- [Tutorial: variables and questions](#tutorial-variables-and-questions)
- [Tutorial: decisions and loops](#tutorial-decisions-and-loops)
- [Tutorial: two things at once](#tutorial-two-things-at-once)
- [Tutorial: add a library](#tutorial-add-a-library)
- [Tutorial: write your own library](#tutorial-write-your-own-library)
- [The offline Studio](#the-offline-studio)
- [Drawing with animated sprites](#drawing-with-animated-sprites)
- [Games and pictures](#games-and-pictures)
- [Sharing with EShare](#sharing-with-eshare)
- [Saving, exporting and keys](#saving-exporting-and-keys)
- [Runtime and library differences](#runtime-and-library-differences)
- [Errors and troubleshooting](#errors-and-troubleshooting)
- [Keyboard and accessibility](#keyboard-and-accessibility)

## What is E++?

E++ is an English-like programming language. It has a browser Studio for writing and running projects, a native C++ command-line engine, and a Python runner. The engines share core language rules and project-file support, but not every visual feature or library is available in each engine.

The three rules to remember:

1. Use **double quotes for text**: `"Hello"`.
2. Use **single quotes for variable names**: `'score'`.
3. Write **maths without quotes**: `2 plus 3`.

`say hello` is not a text shortcut: it produces an unquoted-text error. Use `say "hello"`. Variable names are case-insensitive. Notes use `note [explanation]`; `#` and `//` are not E++ comments.

## Start and find your way around

Run `npm start` with Node.js 18 or newer, and open `http://localhost:8000` on the same machine. Opening `index.html` directly works offline for the editor, Draw, Game and EShare.

- **Files:** select a project, create one, rename it or restore missing examples. Existing files are not overwritten by the restore action.
- **Code:** write your program; syntax highlighting and line numbers follow the editor. Use **Wrap** for long lines.
- **Output:** see text, errors and visual canvases. **Run code** executes; **Stop** interrupts a running program.
- **Libraries:** insert a library declaration. **Learn** opens interactive lessons, and **Wiki** opens this guide in the same tab. Use **Back to Studio** to return to your project.
- On narrow screens, Studio scales the same workspace down. Use **Tools** for project actions and Settings → Edit Studio to arrange launcher shortcuts.

Settings offers Studio animations and an appearance reset. Disabling Studio animations or enabling reduced motion in your operating system only affects the interface, not animations in Draw or Game.

The Studio keeps personal working files and linked pictures in the current browser. Do not rely on a browser as your only backup: export important projects and their keyring.

## Tutorial: output and maths

Create a new `.enpp` file, type this and press **Run code**:

```text
note [My first program]
say "Hello, E++!"
say 7 plus 5
say 2 plus 3 times 4
say "2 plus 3"
```

The last line prints the words inside the quotes, not their calculated value. Arithmetic supports `plus`, `minus`, `times`, `divided by` and operators such as `+`, `-`, `*` and `/`. Parentheses can group arithmetic. A division by zero is an error.

## Tutorial: variables and questions

```text
let 'name' be "Ada"
let 'score' be 10
say "Hello, ", 'name'
let 'score' be 'score' plus 1
say "Score:", 'score'
ask "What is your name?" and save the output as 'visitor'
say "Welcome, ", 'visitor'
```

The `ask` line waits for input in the console. `let`, `define ... as`, and `set ... to` can assign values. `say` can join several pieces with commas; text still needs double quotes, and variable references need single quotes.

## Tutorial: decisions and loops

```text
let 'score' be 5
if 'score' is greater than 3 then say "Great work!"
otherwise say "Keep trying!"

repeat 3 times
  say "Practice makes progress."
end repeat

let 'count' be 1
while 'count' is less than 4 do
  say 'count'
  let 'count' be 'count' plus 1
end while
```

Place `otherwise` on the next line, not after the first `say`. Blocks can also use `if ... then:`, `else:` and `end if`. Close every `repeat`, `while`, `forever`, and block `if` with the corresponding `end`. Syntax is checked even in a branch that does not run.

`repeat until` is the loop that runs first and checks afterwards, so the body always happens at least once:

```text
let 'count' be 1
repeat until 'count' is 4
  say 'count'
  let 'count' be 'count' plus 1
end repeat
```

A `forever` block repeats until stopped. The built-in `the version of E++` expression returns the current runtime version:

```text
let 'Eversion' be the version of E++
say "E++ ", 'Eversion'
```

## Tutorial: two things at once

New in 1.5a2: a condition can join two others with `and` or `or`, or turn one around with `not`. No library is needed, and every comparison you already know works on either side:

```text
let 'score' be 12
let 'lives' be 3
let 'day' be "Saturday"

if 'score' is at least 10 and 'lives' is greater than 0 then say "Play on!"
if 'day' is "Saturday" or 'day' is "Sunday" then say "It is the weekend!"

let 'ready' be 0
if not 'ready' then say "Not ready yet"
if ('score' is 10 or 'score' is 12) and 'lives' is 3 then say "Grouped"
```

`and` means both halves are true, `or` means either is true, and `not` reverses one condition. `and` binds tighter than `or`; brackets group a whole condition when you want a different order. Both joins stop as soon as the answer is known, so `if 'ready' is false and 'unused' is 1 then ...` never looks up `'unused'`.

The same joins work in `while`, `repeat until` and `wait until`:

```text
while 'count' is less than 5 and 'go' is true do
  say 'count'
  let 'count' be 'count' plus 1
end while

wait until 'ready' is true and 'count' is at least 3
```

A connector with nothing after it (`if 'score' is 10 and then say "Play"`) is `E078` **Dangling Condition**. Words that belong to another sentence still belong to it: `is greater than or equal to 5` and `a random number between 1 and 6` are unchanged.

## Tutorial: wait until something happens

`wait until` is new in 1.5a1 and needs no library. The program pauses and
carries on the moment the condition becomes true, then continues on the next
line:

```text
let 'ready' be 0
say "Getting things ready..."
let 'ready' be 1
wait until 'ready' is 1
say "Ready!"
```

A condition that never becomes true would wait forever, so give the wait a
deadline when the value comes from outside the program. `wait at most` gives up
quietly after that much time and the program simply continues:

```text
wait at most 5 seconds until the "Up arrow" key is pressed
say "Either the key was pressed, or five seconds passed."
```

The condition is written exactly like an `if` condition, including the new
plain-English comparisons: `is at least`, `is at most`, `is different from`,
`is no more than` and `is more than`.

## Tutorial: delete a file

The Files library writes, appends, reads — and now deletes:

```text
add the "Files" library
write "Notes from today." to file "notes.txt"
read the file "notes.txt" and save the output as 'Notes'
say 'Notes'
delete the file "notes.txt"
```

`delete the file` and `remove the file` mean the same thing. Deleting a file
that is not there reports `E076` rather than quietly doing nothing, so a typo
in the name is easy to spot.

## Tutorial: pause a program

`wait` pauses, and it needs no library. The unit is `seconds`, `second`,
`milliseconds` or `millisecond`:

```text
say "Starting..."
wait 2 seconds
wait 250 milliseconds
sleep 0.5 seconds
say "Done."
```

`add the "Time" library` is only for the clock — `the current date`,
`the current time`, `the current year` and `the current timestamp`.

## Tutorial: add a library

A library unlocks extra words. Use a `.enppl` project and add it before using its features:

```text
add library "Math"
add library "Strings"
say the square root of 144
say the uppercase of "hello"
```

Other common libraries include Random, Time, Files, System and Python. The full Studio also offers Colors, Draw, Game and ImprovedWait. The ZIP has ImprovedWaitLite rather than ImprovedWait and does not contain Colors, Draw or Game. A missing declaration reports `E301`; a library not in that build reports `E302`.

To add a `.lepp` library you were given, put it in the `libraries` folder of `E++.zip` (or import it in the Studio, where it is kept in this browser). `add library "Name"` finds it there and nowhere else. A sealed `.lepp` needs its key: the Studio looks in its keyring, and the CLI takes `--key HEX` or `--keyring epp-keys.json`.

## Tutorial: write your own library

New in 1.5b1, and repaired in 1.5b2. A library is a set of words you choose, each backed by a small E++ body.

Open **Libraries → Library Creator**, give it a name, and fill in one feature per row:

| Words | Kind | Body |
| --- | --- | --- |
| `roll a die` | statement | `let 'die' be a random number between 1 and 6` / `say "You rolled ", 'die'` |
| `double it` | function | `let 'result' be it times 2` |

**Save** seals it and keeps the key with it in this browser, so `add library "Dice"` works straight away — and still works after a reload:

```text
add library "Dice"
roll a die
```

Two files come out of the creator:

- **`.cenppl`** — the library *and* the program that uses it, in one readable file. Hand it to someone and it is a complete project.
- **`.lepp`** — the same library sealed, for sharing without showing its source. It needs its key, and it belongs in the `libraries` folder.

The four kinds behave differently: a **statement** is a command, a **function** sets `'result'` and gives it back, a **condition** is read inside `if`/`while`/`repeat until`/`wait until`, and a **value** is read where a value belongs. A body shares the program's scope, so it sees the program's variables.

Each library in the list has **Insert** (write its `add` line), **Edit** (reopen it in the form), **Copy .cenppl**, **Download .lepp** and **Delete**. Deleting removes the library and its words; a `.lepp` you already downloaded is a separate file and is not touched.

A first word that E++ already uses (`say`, `let`, `if`, …) is refused: the built-in would always win. On the command line, `python3 libraries.py new Dice` starts one, `add-feature` adds a feature, `check` validates it and `seal` makes the `.lepp`. The JavaScript twin does the same without Python: `node tools/build-library.mjs …`, or `npm run library -- …`.

## The offline Studio

`offline.html` is the whole Studio in one file — styles, scripts and the example libraries are inlined, so it needs no server and makes no network requests. Copy it anywhere (a USB stick, a machine with no internet, a `file://` path) and everything works: the editor, **Run code**, the tutorials and the Library Creator. `E++.zip` ships it next to `index.html`.

## Drawing with animated sprites

Draw is available in the full Studio, not in `E++.zip` or the command-line engines. Any single-quoted variable name can become a visible, controllable cursor.

```text
add library "Draw"
define 'pencil' as drawing sprite
set the color of 'pencil' to "#ffcc88"
set the speed of 'pencil' to 200
'pencil' move right "100"
'pencil' move down "100"
'pencil' move left "100"
'pencil' move up "100"
```

- Each sprite starts at the centre, `(0, 0)`, with its pen down and its own color and speed. Right increases x; down increases y.
- Program moves animate at **240 pixels per second by default**. Set a positive speed up to 100,000 pixels per second: `set the speed of 'pencil' to 60`. You may use a numeric expression or variable.
- `set the speed of 'pencil' to instant` explicitly skips animation for that cursor. Change the speed again to restore animation.
- The console’s **Cursor** and **Speed** menus select and adjust a sprite, including while it moves. Arrow buttons move the selected cursor 10 pixels immediately; focus the canvas to use arrow keys, or hold Shift for one-pixel steps.
- `lift the pen of 'pencil'` moves without a trail; `lower the pen of 'pencil'` resumes drawing. `clear the drawing` clears trails without moving cursors. A new run resets them.
- A move waits for its animation before the program continues. **Stop** interrupts it at its current position. Assigning an ordinary value to a drawing variable removes that cursor.

## Games and pictures

Game is Studio-only. Start with `game_showcase.enppl`, or write:

```text
add library "Game"
set the game window to 640 by 480
set the game background to "night"
create the actor 'hero'
put the actor 'hero' at 0 and 0
'hero' move right "50"
```

Choose **Image** after adding Game, select a local picture, give it the name `hero`, and link it. The picture panel can insert the actor setup for you. Local files are decoded and resized before being linked; they are stored as embedded image data, not fetched from a remote server when the game runs. Transparency is preserved. The included example has two embedded starter pictures.

A broken or unsupported upload is refused with a message. If an older link or an external URL fails, the panel explains that it could not load and the game displays a labelled tile; unlink and upload the picture again. A URL or relative filename written in code still depends on that resource being available. Exported and EShare projects carry their linked embedded pictures.

The game window uses its centre as `(0, 0)`. `set the size of the actor 'hero' to 2` doubles its size. `show`, `hide`, and `if 'hero' is touching 'gem' then ...` work with actors. A `play the game` / `end the game` block runs once per frame. Add Keyboard for checks such as `if the "Up arrow" key is pressed then 'hero' move up "5"`; use **Stop game** or `stop the game` to finish. ImprovedWait adds actor pause, resume and wait features.

## Sharing with EShare

Open **Tools → EShare** and choose your current project or an `.enpp` / `.enppl` file. Copy the resulting code and send it to someone; they can use **Tools → Import** and paste it to open a new local copy. The code includes embedded pictures. An encrypted file selected for sharing must first be unlockable by the keyring on that device.

EShare codes include their decryption key. Anyone holding a code can read the project, so never share secrets. EShare works locally without a server. The former gallery API remains available for compatibility, but is no longer the Studio sharing interface.

## Saving, exporting and keys

The editor auto-saves working files in the browser. `.enpp` denotes a pure program; `.enppl` is used for programs with libraries. The command-line engines also accept older `.eppl` and `.eppla` examples.

**Export** downloads a sealed project and keeps its key in this browser. **Keys** can export a keyring file and import it on another machine. Keep the keyring private and back it up alongside the project; a sealed project cannot be opened without a matching key. The CLI accepts `--keyring epp-keys.json project.enppl`. Studio-exported projects include linked pictures. EShare includes its key in the code; anyone with it can open the project.

## Runtime and library differences

The Studio loads `src/lexer.cpp` compiled to WebAssembly and consumes its real tokens in a JavaScript evaluator. It is not running the C++ parser or interpreter in the browser. If the compiled lexer is unavailable, execution stops with `E601`; there is no silent alternate lexer.

The native `./epp` uses the C++ lexer, parser and interpreter. `python3 epp.py` uses the Python engine. Their core syntax and diagnostics overlap with Studio, but they do not provide its Draw or Game canvas. Studio translates a subset of Python to JavaScript and is not a full Python interpreter. The command-line Python bridge can run Python on the machine; only run code you trust.

`lexer.py` is more than the Python runner's lexer. It can also inspect a program without running it (`tokens`, `check`, `stats`, `keywords`, `highlight`) and handle sealed projects from the command line (`keygen`, `seal`, `open`, `fingerprint`, `is-vault`). The legacy form `python3 lexer.py program.enpp` still prints the token stream.

In the full Studio: Math, Random, Strings, Colors, Console, Time, Files, System, Python, Keyboard, Draw, Game and ImprovedWait are available. In `E++.zip`: Colors, Draw, Game and ImprovedWait are unavailable, while ImprovedWaitLite is available. The archived native and Python runners also reject Colors. The full repository’s native and Python runners retain Colors. Availability does not imply identical OS, filesystem, Python or graphical behavior across engines.

Build the native engine with `make`, run tests with `make test` and `npm test`, and rebuild the archives with `make zip`. Browser regression tests require Playwright and a local Chromium executable; see the repository test scripts.

## Errors and troubleshooting

Every message has a permanent code in 1.5a2. The split is exact:

| Family | Count | What it means |
| --- | --- | --- |
| `E001`-`E078` | 78 | General errors. The program stops at the mistake. |
| `W001`-`W006` | 6 | Warnings. The program keeps running. |
| `Z001`-`Z005` | 5 | Only possible inside `E++.zip`, the standalone build. |
| `F001`-`F015` | 15 | Fatal lexer errors: the source cannot be read. |

The full catalogue, code by code with its fix, is in `LANGUAGE.md` §14. The
short version, by area:

- **`E001`-`E014` values and quotes:** text needs double quotes, variables need
  single quotes. `E005` is an unfinished `"`, `E007` an empty `'name'`.
- **`E015`-`E027` statements and blocks:** `E015` is a word E++ does not know,
  `E017` an ending with no opening, `E018` a block that never closes, `E019`
  the wrong ending, `E020` a missing `then`, `E021`/`E022` `otherwise` in the
  wrong place.
- **`E028`-`E041` variables:** `E028` undefined, `E030` a name without single
  quotes, `E031` a definition with no value, `E032`/`E037`/`E038` maths on
  something that is not a number.
- **`E042`-`E051` libraries:** `E042` library not added, `E043` unknown name,
  `E044` name not in double quotes, `E046` a library file that is not `.eppla`.
- **`E052`-`E055` files, `E056`-`E059` saved projects:** a damaged archive is
  `E057`; a key that does not open the project is `E059`.
- **`E066`-`E070` running:** `E066` division by zero, `E068` an endless loop.
- **`E071`-`E075` pictures, sprites and Game:** an unknown actor is `E073`.
- **`E076`-`E077` deleting files:** `E076` is a file that is not there,
  `E077` is a delete that failed for another reason.
- **`E078` dangling conditions:** an `and`, `or` or `not` with no condition
  after it. Write the second condition, or remove the extra word.

Warnings never stop the program. `W001` is an equation inside double quotes
(`say "1 plus 1"` prints `1 plus 1`), `W002` a variable name that looks like
text, `W003` a library added but never used, `W004` a statement continued on
the next line, `W005` a number written as text, and `W006` a `wait until`
sitting inside a loop, where nothing the loop does can run while it waits.
Studio lists them before you run, and the engines report them live.

`Z001` Colors, `Z002` Draw, `Z003` Game and `Z004` ImprovedWait only exist in
the full Studio, so `E++.zip` names them precisely instead of saying "not in
this build". `Z005` covers a build without the JavaScript runtime.

F codes are reserved for lexer failures; parser mistakes use E codes. An
unterminated Python block is a general end-of-program error (`E064`). If the
compiled C++ lexer cannot boot, Studio reports a critical lexer failure (`F015`)
and refuses to guess or silently fall back.

## Keyboard and accessibility

Use `Ctrl+Enter` or `Cmd+Enter` to run, and `Ctrl+S` or `Cmd+S` to save. In the editor, `Ctrl+F` / `Cmd+F` opens Find and `Ctrl+H` / `Cmd+H` opens Replace. Search is literal and case-insensitive by default; turn on Match case when needed. Enter moves to the next result, Shift+Enter to the previous one, and Replace all updates every match in the current file. Press `Ctrl+Shift+P` (`Cmd+Shift+P` on Mac) to open Tools and search Studio features and local projects. Use Edit shortcuts in Tools or the sidebar to choose which features appear in each location. Dialogs retain keyboard focus and close with Escape. The mobile workspace and Draw controls have touch targets; the canvas is keyboard-focusable. The Output panel is a live region. Use browser zoom, high-contrast mode and line wrapping as needed.
