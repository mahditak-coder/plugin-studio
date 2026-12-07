// نقطهٔ ورود UI: اتصال رویدادها و هماهنگسازی تبها.
import { initTabs, initStream, badges } from './core.js';
import { bootstrap, initProjects } from './projects.js';
import { initChat, onProject as chatOnProject, onEvent as chatEvent, loadChat } from './chat.js';
import { onProject as filesOnProject, initFiles } from './files.js';
import { initPreview, onProject as previewOnProject } from './preview.js';
import { initTests, onProject as testsOnProject } from './tests-ui.js';
import { initOutput, onProject as outputOnProject } from './output.js';
import { render as settingsRender } from './settings.js';

function sync() {
  chatOnProject();
  filesOnProject();
  previewOnProject();
  testsOnProject();
  outputOnProject();
  settingsRender();
  badges();
}

window.addEventListener('ps-project', sync);
window.addEventListener('ps-event', (e) => {
  chatEvent(e.detail);
  if (e.detail?.kind === 'done' && e.detail.slug === undefined) return;
  if (e.detail?.kind === 'status') loadChat();
});

initTabs();
initStream();
initProjects();
initChat();
initFiles();
initPreview();
initTests();
initOutput();
sync();
bootstrap();
