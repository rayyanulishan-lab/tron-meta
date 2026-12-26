# Light mode and profile theme control

## What will change
- Add a full light color palette while keeping the existing premium dark theme unchanged.
- Add a **Change Theme** option on the Profile page with clear Light and Dark choices.
- Apply the selected theme across the whole site immediately and remember it on the device.
- Prevent a dark flash while the app first opens.

## Technical details
- Theme colors will use the existing semantic design tokens so shared pages and controls update consistently.
- Store only the visual preference locally; no account or backend changes are needed.
- Check the Profile flow and key screens at mobile size, then confirm the preview builds cleanly.
