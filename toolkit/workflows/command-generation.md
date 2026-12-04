# Command generation

Load the relevant capability module and this workflow. Before composing a command, determine only material requirements: input/output paths, format/codec, quality/size goal, resolution/frame rate/bitrate/audio settings, stream selection, compatibility, acceleration, and the user's shell. Ask only questions that can change the command. If a safe default suffices, state it briefly.

## Validate before presenting

Check syntax, option position (input versus output), codec/container compatibility, stream mapping, filter/build availability, quoting/escaping for the stated shell, output extension/path, whether re-encoding is required, overwrite protection, and likely quality loss or stream removal. Use official documentation for technical reference; use installed help only with permission. If not independently verified, say the command is proposed, not tested. Never invent local support.

## Response format

- **Operation:** selected task.
- **Purpose:** result intended.
- **Command:** shell-appropriate command.
- **Explanation:** important flags and arguments.
- **Expected result:** file or behavior.
- **Verification:** useful check, when appropriate.
- **Important notes:** only relevant risks, limits, and trade-offs.

Do not add unrelated advanced alternatives. A request for a command is not authorization to run it.
