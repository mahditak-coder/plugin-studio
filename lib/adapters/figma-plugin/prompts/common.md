# قواعد Figma Plugin

- manifest.json با name، api، main، editorType و documentAccess.
- ui.html فقط در subtypeهای UIدار؛ پیام‌ها با type whitelist و طول محدود.
- networkAccess حداقلی و فقط برای دامنهٔ واقعی؛ default ["none"].
- کلید API در clientStorage و ماسک؛ هرگز در UI یا سورس hardcode نشود.
- Widget و Plugin با هم مخلوط نشوند.
- بدون eval، بدون remote script و CDN.
- عملیات تغییردهنده فقط روی selection یا پس از اقدام روشن کاربر.
