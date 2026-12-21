# The E++ Language Reference (1.5)

> **"Looks like English, feels like english, and is english"**

This is the language reference for **E++ 1.5 stable**. It covers the language
itself, the project files you download and import, and the libraries that ship
with this release. The stable 1.5 release does not change the 1.5 beta language
syntax; it brings those features together across the browser, C++ and Python
runtimes.

**What is new in 1.5a2**

* **Conditions can say `and`, `or` and `not`** — `if 'score' is at least 10
  and 'lives' is greater than 0 then ...`, `if 'day' is "Saturday" or 'day' is
  "Sunday" then ...`, `if not 'ready' then ...` (§4). No library is needed.
* **Brackets group a whole condition** — `if ('a' is 1 or 'b' is 2) and 'c' is
  3 then ...`. Without brackets, `and` binds tighter than `or`.
* **Every branch and loop condition reads them** — `if`, `while`,
  `repeat until`, `wait until` and `wait at most ... until`, in the Studio,
  the JavaScript core, `epp.py` and the native `epp` engine (§5, §11).
* **Short-circuiting** — the right half is not evaluated when the left half has
  already decided the answer.
* **`E078` Dangling Condition** — a connector with no condition after it is
  explained instead of producing a confusing value error. The catalogue is
  now 114 codes (§14).

**From 1.5a1, still core E++:** `wait until` and `wait at most`, plain pauses,
`delete the file`, `repeat until`, the plainer comparisons (`is at least`,
`is at most`, `is different from`, `is no more than`) and booleans that print
as `True` and `False`.

---

## 1. File formats

| Extension | Use |
| --- | --- |
| `.enpp` | A pure E++ program: no libraries. |
| `.enppl` | A program that uses libraries (`add the "Math" library`, …). |
| `.eppl` / `.eppla` | Older example extensions accepted by the command-line engines; use `.enpp` / `.enppl` for Studio projects. |
| `.enpp` / `.enppl` **downloaded from the Studio** | A project file. E++ opens it with the key it keeps for that project. |
| `.cenppl` | A program **plus the definition of the custom library it uses** (1.5b1). Readable, and complete on its own: the header, one fenced body per feature, then the program. |
| `.lepp` | A **sealed custom library** (1.5b1). The same bytes, sealed with the project container. It needs its key, and lives in the `libraries` folder. |

### Project files

- **Export** downloads the file; **Import** opens it again.
- The Studio keeps one key per project in this browser, so you never type a key
  to open your own work. **🔑 Keys** exports them as `epp-keys.json` and
  imports that file elsewhere.
- The command-line engines read the same keyring:

  ```bash
  ./epp --keyring epp-keys.json project.enppl
  python3 epp.py --keyring epp-keys.json project.enppl
  ```

- A file that E++ did not write is refused (`E056`) instead of half-read. Copy
  the code into a new file in the Studio instead, or write it from the CLI:

  ```bash
  ./epp --save plain.enpp -o saved.enpp
  ```

- `lexer.py` can inspect and seal projects without running them:

  ```bash
  python3 lexer.py check project.enpp
  python3 lexer.py tokens project.enpp --json
  python3 lexer.py seal project.enpp --key HEX --out project.epp
  python3 lexer.py open project.epp --key HEX --out project.enpp
  ```

The repository's own example is `examples/17_saved_project.enpp`, opened with
`examples/epp-keys.json`; the Studio picks that example keyring up on boot, so
the demo opens in the browser as well.

`add the "<Name>" library` opens the libraries below. A library project must be
saved as `.enppl`.

---

## 2. The 3 Golden Rules

1. **NO quotes for Math**:
   - `say 1 plus 1` ➔ `2`
   - `say 2 times 3` ➔ `6`
2. **SINGLE quotes for Variables**:
   - `let 'Grade' be 29`
   - `let 'Student' be "Sam"`
   - *Never use double quotes for variable names! Double quotes are reserved for text.*
3. **DOUBLE quotes for Strings**:
   - `say "Hello, World!"`
   - `say "1 + 1"` ➔ literal text `"1 + 1"`.

### Migrating to 1.3

Literal text must always be quoted: `say hello` and `let 'Student' be Sam`
now report `E001`; write `say "hello"` and `let 'Student' be "Sam"`.
Unrecognized statements are errors (`E015`), not implicit output. Syntax
checks also inspect inactive branches. Libraries still have their own grammar:
for example `add library Math` is a library declaration, not a text value.

### Migrating to 1.5a2

Nothing you wrote for 1.5a1 has to change. `and`, `or` and `not` were already
words inside E++ sentences (`ask "Name?" and save ...`, `is greater than or
equal to`), so joining conditions never changes what an older program means.
An `and` that joins two conditions is only read where a condition is expected:
an `ask ... and save the output as ...` line is still one question.

### Migrating to 1.5a1

Nothing you wrote for 1.4 has to change. Two things read differently:

* Booleans print as `True` and `False` (they used to print `true` and `false`),
  so a `say` of a condition matches the capital letter students see in school.
* `wait until` no longer asks for a wait library. A program that still says
  `add the "ImprovedWaitLite" library` keeps working; the line is simply not
  needed for the wait itself.

---

## 3. Notes & Comments

```text
note [This is a comment note in E++]
note [Notes are ignored during execution and document your program]
```

`//` and `#` are rejected with `F011`.

---

## 4. Conditionals

### Single-line `if` / next-line `otherwise`

```text
if 'Score' is greater than 50 then say "Passed!"
otherwise say "Failed."
```

- `otherwise` on the same line as `if ... then` ➔ `E021`.
- A standalone `otherwise` ➔ `E022`.
- A block ended with the wrong word ➔ `E019`; a block that never ends ➔ `E018`.

### Block form

```text
if 'Score' is greater than 50 then:
    say "Passed with flying colors!"
else:
    say "Needs improvement."
end if
```

### Saying a comparison out loud

Conditions understand the words people actually use. Every line below does the
same thing in every engine (new in 1.5a1, earlier releases had a smaller set):

| You write | It means |
| --- | --- |
| `'a' is 5` · `'a' equals 5` | exactly 5 |
| `'a' is equal to 5` · `'a' is exactly 5` · `'a' is exactly equal to 5` | exactly 5 |
| `'a' is not 5` · `'a' is not equal to 5` · `'a' is different from 5` | anything but 5 |
| `'a' is greater than 5` · `'a' is more than 5` | above 5 |
| `'a' is less than 5` | below 5 |
| `'a' is at least 5` · `'a' is no less than 5` | 5 or more |
| `'a' is at most 5` · `'a' is no more than 5` | 5 or less |
| `'a' is greater than or equal to 5` | 5 or more |
| `'a' is less than or equal to 5` | 5 or less |

`is not a number` works inside `if` as well as in `check if`, and the library
conditions in §9 and §10 read the same way.

### Saying two things at once (new in 1.5a2)

A condition can join two other conditions with `and` or `or`, or turn one
around with `not`. Each side is any condition above — a comparison, a library
condition such as `is touching`, a bare truthy value, or another join:

```text
if 'score' is at least 10 and 'lives' is greater than 0 then say "Play on!"
if 'day' is "Saturday" or 'day' is "Sunday" then say "Weekend!"
if not 'ready' then say "Not ready yet"
if not 'ready' and 'lives' is 3 then say "Still waiting"
```

| You write | It means |
| --- | --- |
| `<a> and <b>` | both conditions are true |
| `<a> or <b>` | at least one condition is true |
| `not <a>` | the condition is false |
| `( <a> or <b> ) and <c>` | brackets choose the order |

`and` binds tighter than `or`, so `a or b and c` means `a or (b and c)`;
brackets make any other order explicit. Both joins **short-circuit**: a false
`and` and a true `or` stop before evaluating the other half. That means
`if 'ready' is false and 'unused' is 1 then ...` does not complain about a
variable you never defined.

The same joins work in every place E++ reads a branch or loop condition:
`if`, `while ... do`, `repeat until`, `wait until` and `wait at most ... until`
(§5, §11). They are core E++ — no `add` line — and the connector words that
belong to a comparison or another phrase are left alone: `is greater than or
equal to 5` and `a random number between 1 and 6` do not split into two
conditions.

A join with nothing after it is `E078` **Dangling Condition**, with the line
and column of the stray `and`, `or` or `not`:

```text
if 'score' is 10 and then say "Play"   -> E078
```

---

## 5. Loops

**Repeat a fixed number of times.** The colon is optional; `end repeat` closes
the block either way.

```text
repeat 3 times:
    say "E++ makes programming read like a book!"
end repeat

repeat 2 times
    say "Again"
end repeat
```

**Repeat until something is true** (new in 1.5a1). The block runs first, then
the condition is tested. That means the body always runs at least once — which
is exactly what "keep asking until they say yes" means in English.

```text
let 'Count' be 1
repeat until 'Count' is 4
    say "Round ", 'Count'
    let 'Count' be 'Count' plus 1
end repeat
```

`repeat until` closes with `end repeat`, the same as a counted repeat. A loop
that is still not finished after 100000 rounds stops with `E068`.

**Repeat while something is true.** `do` (or a colon) opens the block and
`end while` closes it. The condition is checked before every round, so a
condition that is already false runs the body zero times.

```text
let 'n' be 1
while 'n' is less than 4 do
    say 'n'
    let 'n' be 'n' plus 1
end while
```

A counter plus a running total is the same shape:

```text
let 'Total' be 0
let 'n' be 1
while 'n' is less than 6 do
    let 'Total' be 'Total' plus 'n'
    let 'n' be 'n' plus 1
end while
say "The sum is ", 'Total'
```

**Repeat forever.** Use `forever` and `end forever` for a block that runs until
it is stopped. Every E++ runtime keeps a loop safety limit; the Studio Terminal
can also interrupt a running program with Escape.

```text
forever
    say "Still running"
end forever
```

---

## 6. Variables and asking

```text
let 'Grade' be 29
let 'Student' be "Sam"

ask "What is your name?" and save the output as 'Name'
say "Hello ", 'name', ", welcome to E++!"
```

Variable names are case-insensitive in use, and `let` re-assigns cleanly. The
built-in expression `the version of E++` returns the version of the runtime, so
examples can introduce themselves without hard-coding a release number:

```text
let 'Eversion' be the version of E++
say "Welcome to E++ ", 'Eversion'
```

```text
let 'Score' be 'Score' plus 1
```

---

## 7. Output

```text
say "Hello"
say 1 plus 1
say "Hello ", "World! ", "Welcome to E++!"
say "Hello " and concat it with "World!"
say 1 + 2 and concat it with 2 + 3 with the seperation method of "-"
note [Colored output is only in the full Studio, not E++.zip]
```

---

## 8. Python integration

```text
add the "Python" library

run the python code "print('Hello from Python')"
run the python code "result = 42" and save the output as 'Answer'

run the python code:
    import math
    print(f"Square root of 144 is {math.isqrt(144)}")
```

Multi-line blocks preserve indentation, comments and strings. Studio translates
a subset of Python to JavaScript and provides partial standard-library shims;
it is **not** a full Python interpreter. The Python CLI uses its installed
Python runtime. `turtle` is prohibited in every engine (`E048`).

---

## 9A. The Draw library (Studio only)

Draw is available in the **full E++ Studio only**. `E++.zip` and the C++ and
Python CLI runtimes do not include it; adding Draw there reports `Z002`.

```text
add the "Draw" library
define 'pencil' as drawing sprite
let 'spark' be drawing sprite
set the speed of 'pencil' to 200
set the speed of 'spark' to instant
set the color of 'pencil' to "#ffcc88"
'pencil' move right "80"
'pencil' move down "60"
lift the pen of 'spark'
'spark' move left "40"
lower the pen of 'spark'
'spark' move up "30"
clear the drawing
```

- Any single-quoted name works. `define ... as`, `let ... be`, and `set ... to`
  create a sprite and immediately show its labelled cursor in the console.
- Each sprite starts at the center `(0, 0)` with its pen down. Right increases
  x; down increases y. Move `up`, `down`, `left` or `right` by a quoted numeric
  pixel distance. Each sprite keeps its own position, pen and color.
- Program moves animate at 240 pixels/second by default. `set the speed of
  'name' to 200` changes that sprite (valid range: greater than 0 up to 100000
  pixels/second); `set the speed of 'name' to instant` moves without animation.
  A move completes before the next statement; Stop interrupts it. The console
  speed menu adjusts the selected cursor while it moves. Manual arrows move
  immediately.
- `lift the pen of 'name'` moves without drawing; `lower the pen of 'name'`
  resumes drawing. `set the color of 'name' to "purple"` accepts CSS colors.
- `clear the drawing` clears trails but keeps sprites and their positions.
  A new run resets the drawing surface. Assigning a normal value to a drawing
  variable removes its cursor.
- In the console, select a cursor and use the arrow buttons. Alternatively,
  focus the canvas and use the arrow keys: ten pixels per press, or one while
  holding Shift. Draw and Game may be used in the same Studio program.

---

## 9. The Game library (`add the "Game" library`)

The pygame zero of E++, in the Studio. Game projects are `.enppl`.

### The window

```text
add the "Game" library
set the game window to 640 by 480
set the game background to "night"
```

Colours can be words (`night`, `sky`, `grass`, `sunset`, `space`, …), hex
(`"#123456"`) or an image.

### Actors

```text
create the actor 'hero'
put the actor 'hero' at 0 and 120
note [An actor size is a multiplier: 1 is normal, 2 is twice as big]
set the size of the actor 'hero' to 2

show the actor 'hero'
hide the actor 'hero'
```

- An actor's **name behaves like a variable that loads its image**.
- `put ... at X and Y` measures from the middle of the window: `0 and 0` is the
  centre, so a game looks the same at any window size.
- A **picture book** belongs to the project: link a picture to a name once and
  that name is that picture from then on. The Studio's **🖼 Image** panel (drop a
  file, name it, press Link) adds the link *and* writes `create the actor 'hero'`
  for you — the picture itself stays out of the program.

### Linking pictures in the program

```text
link the image "hero.png" to the actor 'hero'
link the image "data:image/png;base64,..." to the name 'gem'

create the actor 'hero'
set the image of the actor 'hero' to "hero-alt.png"
```

- `link the image ... to the actor '…'` (or `to the name '…'`) binds a picture to
  a name. `create` and any later `create` of that name use it.
- `set the image of the actor '…' to ...` changes the picture of an actor that
  already exists, and updates the link for that name.
- `create the actor 'hero' with the image "<source>"` still works, and links the
  name as a side effect.
- An actor whose name has no picture yet still runs: it draws a labelled tile,
  and the Studio says how to link one. Unreadable uploads are rejected, and
  failed existing links are identified so you can relink a local image.

### Movement and collisions

```text
'hero' move right "5"
'hero' move up "5"
'hero' move left "5"
'hero' move down "5"

if 'hero' is touching 'gem' then say "Caught it!"
```

### The game loop

```text
play the game
  if the "Up arrow" key is pressed then 'hero' move up "5"
  if 'hero' is touching 'gem' then say "Caught it!"
end the game
```

Everything between `play the game` and `end the game` runs once per frame. The
Studio shows the game pane and a **Stop Game** button while it runs;
`stop the game` does the same from inside the program.

### Actors under control

```text
note [Actor control needs the full ImprovedWait library]
pause the actor 'enemy'
resume the actor 'enemy'
stop the actor 'enemy'
stop every actor
```

---

## 10. The Keyboard library (`add the "Keyboard" library`)

```text
if the "Up arrow" key is pressed then 'hero' move up "5"
if the "Up arrow" key is not pressed then say "Waiting…"
if the "a" key is pressed then say "A is down"
if the "Space" key is pressed then say "Jump!"

say "The last key was: ", the key pressed
wait for a key press
```

Key names are forgiving — `"Up arrow"`, `"arrow up"`, `"Up"` and `"up"` are all
the up arrow, the same holds for down, left and right, and the quotes can be
left out: `if the Up arrow key is pressed then ...`. `"Space"`,
`"Enter"`, `"Escape"`, `"Tab"`, `"Shift"`, `"Control"`, `"Alt"`,
`"Backspace"`, `"Delete"` and every single letter are understood. `any` means
"any key at all".

`the key pressed` returns the most recent key by name, ready to compare with a
string. `wait for a key press` pauses until something is pressed (or 30
seconds pass, so a forgotten program cannot hang forever).

---

## 10A. Files and folders (`add the "Files" library`)

The Files library writes, appends, reads and — new in 1.5a1 — **deletes**
files.

```text
add the "Files" library

write "E++ 1.5a2 project notes." to file "notes.txt"
append " One more line." to file "notes.txt"

read the file "notes.txt" and save the output as 'Notes'
say 'Notes'

note [done with it — remove it]
delete the file "notes.txt"
```

**`delete the file "<name>"`** and **`remove the file "<name>"`** mean the
same thing. Both take text in double quotes (or a variable holding the name):
`delete the file 'Name'` works too. Deleting a file that has already gone is
`E076` — "Cannot Delete A Missing File" — not a silent success, so a typo in
the file name is caught straight away. Anything else that goes wrong while
deleting reports `E077`.

In the Studio the delete is logged in the Output panel ("Deleted the workspace
file ..."), because a browser cannot print to a disk the same way the
command-line engines do. In `epp` and `epp.py` the file really leaves the disk
and the statement prints nothing.

--

## 11. Waiting

### `wait until` — the new core statement (1.5a1)

`wait until` holds the program until a condition becomes true. It is **part of
the language**: no library, no `add` line.

```text
let 'Ready' be 0
say "Getting things ready..."
let 'Ready' be 1

note [this line returns the moment the condition is true]
wait until 'Ready' is 1
say "Ready!"
```

The condition is written exactly like an `if` condition: `is`, `is not`,
`is greater than`, `is at least`, `either ... or`, and so on (§4). E++ checks
it every 25 milliseconds, so the wait finishes almost immediately after the
value changes. A `wait until` that sits inside a loop, with no ImprovedWait
library added, prints the warning `W006`: nothing in the loop can change the
condition, so the wait could never end.

**Always allow a deadline when the value comes from outside the program.** The
`wait at most` form gives up quietly after the time you choose, instead of
waiting forever:

```text
wait at most 5 seconds until 'ready' is 1
wait at most 2 seconds until the "Up arrow" key is pressed
wait at most 750 milliseconds until 'score' is greater than 9
```

If nothing changes the condition before the deadline, the program carries on
with the next line — no error, no print. A wait can hold for two things at
once: `wait until 'ready' is true and 'count' is at least 3` (§4). Every engine also caps a single wait
at 60 seconds (`E067`), so a program can never hang forever by mistake.

There is no library to add for any of it. `wait until` and a plain
`wait 2 seconds` are both core E++, as §11 explains.

### A plain pause needs nothing

`wait` and `sleep` are core E++. Pausing a program is part of the language,
so no `add` line is needed for any of these:

```text
wait 2 seconds
wait 250 milliseconds
sleep 0.5 seconds
wait at most 5 seconds
wait until 'score' is greater than 9
```

The `Time` library keeps the *clock* — `the current date`, `the current time`,
`the current year` and `the current timestamp`. It no longer has anything to do
with pausing.

### ImprovedWaitLite — the extras

Everything below needs a wait library, because it does more than pause:

```text
add the "ImprovedWaitLite" library

note [a named wait, cancelled from elsewhere]
wait 2 seconds as 'intro'
cancel the wait 'intro'

note [a statement that runs after the pause]
wait 1 second and then say "Ready!"

note [the actor-free condition waits, which work with or without it]
wait until 'score' is greater than 9
wait at most 5 seconds until 'ready' is 1
```

Waits cooperate with the game loop: while a program waits, the canvas keeps
drawing frames.

### ImprovedWait — actors

```text
add the "ImprovedWait" library

wait for the actor 'hero' to finish
wait at most 3 seconds for the actor 'hero' to finish

pause the actor 'enemy'
resume the actor 'enemy'
stop the actor 'enemy'
stop every actor
```

`ImprovedWait` includes everything in `ImprovedWaitLite`. The reverse is not
true: `ImprovedWaitLite` has no actor features, which is why it is the one that
ships inside `E++.zip`.

---

## 12. Maths, randomness and words (`Math`, `Random`, `Strings`)

Library words read like the rest of E++. A library has to be added before its
words mean anything (`E042` if it is not):

```text
add the "Math" library
say the square root of 144
say 20 percent of 150
say the minimum of 7 and 12
say the maximum of 7 and 12
say the value of pi
```

```text
add the "Strings" library
say the uppercase of "e++"
say the lowercase of "E++"
say the reverse of "abc"
say the length of "hello"
say the first letter of "hello"
say the last letter of "hello"
```

```text
add the "Random" library
say "Rolling: ", a random number between 1 and 6
```

The Studio also accepts the article-less spelling (`square root of 144`,
`uppercase of "e++"`, `length of "hello"`).

`say` accepts several pieces separated by commas. E++ inserts a space only
where two pieces would otherwise run together, so `say "Hi-", 'Word'` prints
`Hi-there`, `say "Hi", 'Word'` prints `Hi there`, and
`say "Hello, ", 'Name'` prints `Hello, Ada` with one space.

---

## 13. Which libraries are in `E++.zip`

| Library | `E++.zip` | Full Studio |
| --- | --- | --- |
| Math, Random, Strings, Console, Time, Files, System, Python | ✅ | ✅ |
| Colors | ❌ | ✅ |
| Draw | ❌ | ✅ |
| Keyboard | ✅ | ✅ |
| ImprovedWaitLite | ✅ | ❌ |
| Game | ❌ | ✅ |
| ImprovedWait | ❌ | ✅ |

This table describes the browser workspaces. The command-line engines have
no canvas and report `Z002`/`Z003` for Draw and Game. The ZIP’s C++ and Python
engines also reject Colors, including after rebuilding its sources; the full
repository CLI runners still support Colors. Adding an unavailable library
reports its reason instead of pretending it exists. The legacy JavaScript core
also contains an older Image grammar; Studio picture projects use Game's image
panel instead.

---

## 13A. Custom libraries (`.cenppl`, `.lepp`) — new in 1.5b1

A custom library is E++ that you name yourself. It is written as ordinary
feature bodies, saved as a `.cenppl`, sealed into a `.lepp`, and then used with
the same `add library` line as a built-in:

```text
add library "Dice"
roll a die
say flip a coin as words
```

### The `.cenppl` layout

```text
note [@cenppl 1 name="Dice" version="1.0"]
note [@cenppl description="Dice for games."]
note [@cenppl uses Random]
note [@cenppl feature "roll a die" kind=statement]

feature "roll a die":
let 'die' be a random number between 1 and 6
say "You rolled ", 'die'
end feature

note [This is a .cenppl file: the definition above, then the program that uses it.]

add library "Dice"
roll a die
```

- The header lines are `note [@cenppl …]`, so every E++ tool can read the file
  without a library loader, and a `.cenppl` still runs as a program.
- The **kind** is `function`, `statement`, `condition` or `value`. A function
  sets `'result'`; a statement is a command; a condition is read inside an `if`,
  `while`, `repeat until` or `wait until`.
- `uses` names the built-in libraries the bodies need. Adding the custom
  library adds those too, so a program never has to know.
- The first word of a feature can never be a statement E++ already has
  (`say`, `let`, `if`, …): the built-in would always win. Validation refuses it,
  and `add-feature` warns about it.
- A feature body shares the program's scope, so it sees the program's
  variables, and the program sees what the body leaves behind.

### Sealing and installing

The same commands exist in JavaScript, so a machine with only Node.js can build
a library: `node tools/build-library.mjs new Dice`, `check`, `seal`, `open`,
`add-feature`, `list` and `install` (or `npm run library -- …`).

```bash
python3 libraries.py new Dice            # write a starter .cenppl
python3 libraries.py add-feature Dice.cenppl "roll a die" --body 'say "4"'
python3 libraries.py check Dice.cenppl   # validate without running
python3 libraries.py seal Dice.cenppl    # → Dice.lepp, prints Key + Fingerprint
python3 libraries.py open Dice.lepp --key HEX -o Dice.cenppl
python3 libraries.py install Dice.lepp   # copies it into libraries/
python3 libraries.py list libraries/     # what is installed
```

A `.lepp` never carries its key. The engine opens it with `--key HEX`, with a
keyring (`--keyring epp-keys.json` or `EPP_KEYRING`), or with the key this
browser kept in IndexedDB. Without one the library is skipped with a note and
using its words is `E059` — never a crash, never silence.

### Saving a library in the Studio (1.5b2)

A library saved in the Studio is one record in this browser:

| Part | Why |
| --- | --- |
| the `.cenppl` | so the Creator can reopen and edit it |
| the `.lepp` | so **Download .lepp** needs no second step |
| the key | so the sealed file opens, and the words run, next time |
| when it was saved | so the list is newest first |

Every saved library is registered on boot, before the first run, so
`add library "Dice"` and `roll a die` both work in a fresh tab with no keyring
import and no file to find. Each library in the list has **Insert**, **Edit**,
**Copy .cenppl**, **Download .lepp** and **Delete**.

A library saved by 1.5b1 is read and moved into this shape the first time the
Studio opens; nothing is lost. That version stored only the `.cenppl`, which is
why its words stopped working after a reload.

### Where a library is found

The **`libraries` folder beside the program** and nothing else:

```text
E++.zip/
  libraries/
    Dice.lepp
    index.json
```

`libraries/index.json` lists what the archive ships (`name`, `file`, `sealed`,
`description`). A `.lepp` anywhere else in the zip is ignored on purpose: a file
that sits next to a program could arrive with the program. In the Studio, saved
libraries live in **IndexedDB** with their keys, so they survive a reload with
no server and no folder.

### Which engines run a custom library

| Engine | Custom libraries | How |
| --- | --- | --- |
| Studio (JavaScript core) | ✅ | The Library Creator, or the `libraries` bundle it loads on boot. |
| `epp.py` | ✅ | `libraries/`, `--library FILE`, `--libraries DIR`, `EPP_LIBRARY`; keys from `--key`, `--keyring`, `EPP_KEYRING`. |
| C++ `epp` | ❌ | A custom call is `E015`: the native engine has no custom-library loader yet. Use `epp.py` or the Studio. |

A `.cenppl` is still valid E++, so the C++ engine reads its header comments and
runs the program after them; only the custom words themselves are unknown.

---

## 14. Diagnostics

Every message E++ prints has a code. 1.5b1 defines exactly one hundred and
fourteen of them:

| Family | Count | Meaning |
| --- | --- | --- |
| `E001`-`E088` | 88 | General errors. The program stops. Lexical mistakes live here too. |
| `W001`-`W006` | 6 | Warnings. The program keeps running. |
| `Z001`-`Z005` | 5 | Only ever raised by `E++.zip`, the standalone distribution. |
| `F001`-`F015` | 15 | Runtime faults. The engine broke — a custom runtime would not load, memory ran out, the native bridge failed. Never a mistake in your program. |

An error looks like this:

```
[E++ Error E018: Unclosed Block]
  --> game.eppl:7:1
   |
     | repeat 3 times
     | ^
   = Reason: This repeat block has no matching ending.
   = Help: Close the block with its own ending, for example: end repeat
```

A warning is printed the same way but prefixed `[E++ Warning W001: ...]`, and
the program carries on. `EPP.Diagnostics.warnings()` returns them for the
Studio pre-flight, and `EPP.run(source, { onWarning })` streams them live.

Studio tokenizes programs with the same `src/lexer.cpp` as the C++ CLI,
compiled to WebAssembly. Its browser evaluator is JavaScript, not the native
C++ parser and interpreter. If the compiled lexer cannot load, execution stops
with the critical lexer failure `F015`; there is no silent alternate lexer.

### General errors (88)

| Code | Name | What to do |
| --- | --- | --- |
| `E001` | Unquoted Text | Put text in double quotes, or use single quotes for a variable. |
| `E002` | Bare Variable Name | Write the variable name inside single quotes, for example: let 'score' be 0 |
| `E003` | Missing Value | Give the statement a value to use, for example: say "Hello" |
| `E004` | Unfinished Value | Finish the value, for example: say 2 plus 3 |
| `E005` | Unterminated Double Quote | Close the string with a second double quote (") on the same line. |
| `E006` | Unterminated Single Quote | Close the variable name with a second single quote (') on the same line. |
| `E007` | Empty Variable Name | Put a name between the single quotes, for example: 'score' |
| `E008` | Empty Value | Give the statement something between the quotes, or remove the quotes. |
| `E009` | Invalid Character In A Variable Name | Use letters, digits, spaces, underscores or hyphens inside the quotes. |
| `E010` | Value Out Of Range | Use a smaller value, for example: repeat 10 times |
| `E011` | Value Is Not A Number | Use a number, or a variable that holds a number. |
| `E012` | Unsupported Escape Sequence | E++ understands \n, \t, \", \\ and \r inside double quotes. |
| `E013` | Equation Inside Quotes | Remove the quotes so E++ can work out the maths: say 1 plus 1 |
| `E014` | Empty String | Write something between the quotes: say "Hello" |
| `E015` | Unknown Statement | Statements start with a word such as say, let, if, repeat, while, note or add library. |
| `E016` | Empty Statement | Remove the leftover punctuation or put a statement on that line. |
| `E017` | Unexpected Block Ending | Remove the leftover ending, or open the block it belongs to. |
| `E018` | Unclosed Block | Close the block with its own ending, for example: end repeat |
| `E019` | Mismatched Block Ending | An if closes with end if, a repeat with end repeat and a while with end while. |
| `E020` | Missing Then | Write the decision like this: if 1 is 1 then say "Yes" |
| `E021` | Invalid Otherwise Placement | Move otherwise to the line straight after its if. |
| `E022` | Standalone Otherwise | Put otherwise immediately after the if it belongs to. |
| `E023` | Missing Repeat Count | Write the loop like this: repeat 3 times |
| `E024` | Invalid Repeat Count | Repeat needs a whole number from 0 to 100000, for example: repeat 3 times |
| `E025` | Missing While Condition | Write the loop like this: while 'count' is less than 4 do |
| `E026` | Invalid Comparison | Compare with "equal to", "greater than", "less than" or the number tests. |
| `E027` | Invalid Condition | Write a condition such as: if 'score' is greater than 10 then |
| `E028` | Undefined Variable | Define the variable first, for example: let 'score' be 0 |
| `E029` | Variable Already Defined | Pick another name, or change the existing variable with Set. |
| `E030` | Invalid Variable Name | Write the name in single quotes, for example: let 'score' be 0 |
| `E031` | Missing Assignment Value | Give the variable a value, for example: let 'score' be 0 |
| `E032` | Not A Number | Use a number, or a variable that holds a number, in the maths. |
| `E033` | Division By Zero (fraction) | A fraction cannot have zero underneath. Change the number after "divided by". |
| `E034` | Square Root Of A Negative Number | Square roots need a number that is zero or more. |
| `E035` | Invalid Fraction | A fraction cannot have zero underneath. |
| `E036` | Variables Are Not Quoted | Variables use single quotes and text uses double quotes. |
| `E037` | Change Needs A Number | Only numbers can go up or down: define 'score' as 0 first. |
| `E038` | Amount Must Be A Number | Write a number after "by", for example: Increase 'score' by 1 |
| `E039` | Ask Needs A Variable | Save the answer like this: ask "Name?" and save the output as 'name' |
| `E040` | Missing Ask Question | Give the ask a question, for example: ask "Your name?" and save the output as 'name' |
| `E041` | Variable Name Is Too Long | Keep variable names to 64 characters or fewer. |
| `E042` | Library Not Added | Add the library before using what it unlocks, for example: add library "Math" |
| `E043` | Unknown Library | Check the spelling, or look at the Libraries panel for the full list. |
| `E044` | Library Name Not Quoted | Write the library name in double quotes, for example: add library "Math" |
| `E045` | Invalid Library Statement | Write it like this: add library "Math" |
| `E046` | Libraries Need An .eppla File | Rename the file so it ends in .eppla: a file that uses libraries is an .eppla file. |
| `E047` | Python Library Not Added | Add this line above the Python code: add library "Python" |
| `E048` | Python Code Is Not E++ | To run Python, add the Python library and use: python code "..." |
| `E049` | Python Code Block Never Ends | Close the Python block with its own closing quote. |
| `E050` | Empty Python Code | Put the Python code between the quotes: python code "print(1)" |
| `E051` | Library Already Added | Remove the repeated line; the library is already loaded. |
| `E052` | File Needs A Name | Give the file a name such as hello.eppl or game.eppla. |
| `E053` | File Already Exists | Pick a different name, or open the existing file. |
| `E054` | File Not Found | Create the file first, or pick another one in the explorer. |
| `E055` | Wrong File Extension | Files that use libraries are .eppla files; files without libraries are .eppl files. |
| `E056` | Not An E++ Project | Open a project file that E++ saved, or start a new .eppl file. |
| `E057` | Damaged Project File | Download the project again to get a complete file. |
| `E058` | Project Saved By Another Release | Open the project with the release that saved it, then save it again. |
| `E059` | Key Does Not Open This Project | Import the project in the browser that saved it, or add its key. |
| `E060` | E++ Does Not Use This Punctuation | E++ uses words for maths: plus, minus, times, divided by. |
| `E061` | Symbols Are Not Values | Names start with a letter or an underscore. |
| `E062` | Wrong Decimal Separator | Write decimal numbers with a full stop: 2.5 |
| `E063` | Unexpected End Of Line | Finish the statement, or continue it on the next line. |
| `E064` | Unexpected End Of Program | Finish the idea: a value, a condition or a block ending is missing. |
| `E065` | Unclosed Parenthesis | Add the closing ) where the maths ends. |
| `E066` | Division By Zero (numbers) | Change the number after "divided by" so it is not zero. |
| `E067` | The Program Ran Too Long | Check for a loop that never ends. |
| `E068` | Endless Loop | Make sure the loop can finish, or add conditions that eventually stop it. |
| `E069` | Stop Used Outside A Repeat | stop ends a repeat loop, so put it inside repeat ... end repeat. |
| `E070` | Execution Stopped | Press Run again when you are ready. |
| `E071` | Picture Is Empty | Link a picture file to the actor: link the image "hero.png" to the actor 'hero' |
| `E072` | Value Is Not A Picture | Use a picture file such as "hero.png", or pick one with the Image button. |
| `E073` | Unknown Actor | Create the actor first: create the actor 'hero' with the image "hero.png" |
| `E074` | Unknown Image | Define the image first: define 'cat' as image "<picture>" |
| `E075` | Sprite Not Defined | Define the sprite first: define 'pencil' as drawing sprite |
| `E076` | Cannot Delete A Missing File | Check the file name, or use `read the file` first to see what is there. |
| `E077` | Cannot Delete The File | Check the file name and that the folder allows the change. In the Studio, deleting a workspace file needs the file to exist. |
| `E078` | Dangling Condition | Write a whole condition after `and`, `or` or `not`, for example: `if 'score' is 10 and 'lives' is 3 then`. |
| `E079` | Unrecognised Character | E++ uses words for maths. Remove or replace this character. |
| `E080` | Line Contains A Null Character | Remove the invisible NUL character (it usually arrives from a binary file). |
| `E081` | Unrecognised Number | Write numbers as digits, for example 42 or 3.5. |
| `E082` | Word Is Too Long | Keep words to 256 characters or fewer. |
| `E083` | Comment Characters Are Not E++ | E++ notes do not use // or #. Use: note [Your note] |
| `E084` | Invalid Escape Sequence | E++ understands \n, \t, \", \\ and \r inside double quotes. |
| `E085` | The Program Is Too Large To Read | Split the program into smaller files, or move long data into a library. |
| `E086` | Reserved Lexer Code | Not emitted. An unterminated note is the general error `E064`. |
| `E087` | Unexpected End Of Input Inside A Value | Finish the value before the line or the program ends. |
| `E088` | Note Without Brackets | Write notes like this: note [Your note] |

### Warnings (6)

| Code | Name | What to do |
| --- | --- | --- |
| `W001` | Text Looks Like An Equation | Remove the quotes if you wanted the maths: say 1 plus 1 |
| `W002` | Variable Name Looks Like Text | Use double quotes for text and single quotes for variables. |
| `W003` | Library Added But Unused | Remove the library line, or use one of its features. |
| `W004` | Continued On The Next Line | One statement per line keeps the structure clear. |
| `W005` | Number Written As Text | Write the number without double quotes, for example: wait 2 seconds |
| `W006` | Wait Can Never End Here | A `wait until` inside a loop cannot see anything change. Move the wait out of the loop, or give it a deadline: `wait at most 10 seconds until ...` |

### E++.zip only (5)

| Code | Name | What to do |
| --- | --- | --- |
| `Z001` | Colors Live In The Studio | Download the full E++ Studio to print in color. In E++.zip use a plain say statement. |
| `Z002` | Draw Is Not In E++.zip | Download the full E++ Studio to draw with sprites. |
| `Z003` | Game Is Not In E++.zip | Download the full E++ Studio to create games and actors. |
| `Z004` | ImprovedWait Is Not In E++.zip | In E++.zip use ImprovedWaitLite: add library "ImprovedWaitLite" |
| `Z005` | JavaScript Runtime Is Not In E++.zip | Use the native engine or epp.py in E++.zip, or download the full Studio for the JavaScript runtime. |

### Runtime faults (15)

**An F code is never your mistake.** F is the family for the engine breaking —
a custom runtime that will not load, memory exhausted, a native bridge that
failed, a library payload that is corrupt. If an F code appears while you are
writing plain E++, that is a bug in E++: report it with the program that caused
it.

This is the 1.5b1 rule, and it moved codes rather than only relabelling them.
Everything the *program* can get wrong is an E code, including lexical
mistakes that older releases numbered in F:

| Was | Now | Why |
| --- | --- | --- |
| `F011` | `E083` | `//` or `#` used as a note: a mistake in the program. |
| — | `E079` `E080` `E081` `E084` `E088` | Unrecognised character, NUL in a line, broken number, broken escape, note without brackets. |
| `F001`-`F015` | unchanged | Runtime faults, also allocated by custom-runtime authors (`F001`-`F099` is the reserved range; `F001`-`F006` are the built-ins above). |

So `say "unterminated` is `E005`, not an F; `say 1 # note` is `E083`, not `F011`.

| Code | Name | What to do |
| --- | --- | --- |
| `F001` | Custom Runtime Could Not Load | Check the runtime name and that its file is in the `libraries` folder. |
| `F002` | Out Of Memory | Free some memory: run a shorter program or load fewer libraries. |
| `F003` | Native Bridge Failed | The native engine stopped responding. Restart E++ and run again. |
| `F004` | Internal Invariant Broken | This is a bug in E++: report it with the program that caused it. |
| `F005` | Runtime Rejected The Program | Check the runtime documentation for what it supports. |
| `F006` | Library Payload Corrupt | The library file is damaged. Rebuild it from its `.cenppl` source. |
| `F007` | Runtime Timed Out | Give the runtime more time, or split the long work into steps. |
| `F008` | Sandbox Breach Stopped | The program tried to leave the sandbox. Remove that file, network or system access. |
| `F009` | Runtime Crashed | Rebuild or replace the custom runtime, then try again. |
| `F010` | Unsupported Runtime Target | Use a runtime built for the native engine or for `epp.py`. |
| `F011` | Runtime Version Mismatch | Rebuild the runtime with this release of E++. |
| `F012` | Custom Runtime Ran Too Long | A custom runtime deliberately ended the program. Check its limits. |
| `F013` | Runtime Refused The Output | Check the runtime is returning text and numbers. |
| `F014` | Memory Limit Reached | Raise the runtime's memory limit, or make the program use less. |
| `F015` | Lexer Runtime Unavailable | The compiled lexer could not start. Rebuild it with `make`, or reload the page. |
