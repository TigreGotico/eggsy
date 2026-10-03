# Block reference

Six categories, fixed hues (spec section 2 - consistent across forks and
tutorials). Hues are Blockly hue values 0-360.

| Category | Hue | What it does |
|---|---|---|
| About | 290 | Skill metadata (`@name`, `@author`, `@email`, `@license`) |
| When user... | 210 | What the person can say, and what happens then |
| Bot says | 60 | The assistant's replies |
| Variables | 330 | Slots: names the person fills in while talking |
| Layers | 160 | Topics that unlock/lock as the conversation goes |
| Code | 0 | Advanced: one line of Python (hidden until opted in) |

## About

**About this skill** - four optional fields; empty ones are omitted. Exactly
one per skill; a second one is refused at generation.

```eggscript
@name say hello
@author mia
```

## When user...

**When the user says** (C-shape) - the only top-level container. The intent
name is auto-generated from the first emitting row's first three words
(slugified, `_2` dedup); the kid never sees or types it.

```eggscript
# hello_my_name_is
+ hello my name is {name}
```

**Utterance row** - one thing the person might say; multiple rows are
alternatives. Right-click to add up to three slot pills at the end of the
row (e.g. "i am {age:int} {name}").

## Bot says

**Bot says** - one spoken line. May end with one slot reference, picked from a
dropdown limited to the names available at that point (spec 9.2).

**Bot says one of** - a list of lines; right-click the block to add or remove
lines. The language treats the group of `-` lines as a random pick, so the
bot says a different one each time. Every line can carry a slot reference.

**Bot says in order** - the same kind of list, but the lines are spoken one
after another (`>` lines in the text).

**Bot says a random number** - the bot picks a number between two bounds and
says it (with an optional lead-in phrase). It writes the number into
`scope["eggsy_random"]`, so later Bot-says blocks can use it in their
dropdown - kids compose "say a number, then say it again" naturally.

```eggscript
- hi
- hey there
> one
> two
```

```eggscript
- nice to meet you {name}
> let me think
> it is sunny
```

## Variables

**slot: name / type / optional** - declares `{name}`, `{name:int}` (number),
`{name:float}` (decimal), `?` = optional. Names are lowercase, no reserved
words (`scope`, `session`, `lang`, `intent`, `layer`).

**say slot** - a dropdown offering every slot declared in the enclosing
intent plus every name written by an earlier Run-Python block (spec 9.5).

## Layers

Kids name **topics**; the editor maps them to stable integers and the numbers
are never typed (spec 9.4). Three blocks:

- **Only available after** (above a When block): the intent sits in that topic
  and only answers once it is unlocked
- **Unlock topic** / **Lock topic** (inside a When block): emits
  `@enable N` / `@disable N`

```eggscript
@layer 1
# tell_me_about_cats
+ tell me about cats
- meow
```

## Code (advanced)

**Run Python** - one single line of Python, emitted as a fenced code action.
Empty content and backticks are refused (fence integrity). Kids only see this
category after enabling "advanced blocks".

```eggscript
```
scope["result"] = 5
```
```
