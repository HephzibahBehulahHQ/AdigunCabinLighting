import { authenticatedTest as test, expect } from './account-fixture';
import { Buffer } from 'node:buffer';
import { PRESETS } from '../src/scene-engine';
import { createDefaultScenario } from '../operator/scenario-package';

test('scenario import starts a separate account save without reusing the previous row', async ({page}) => {
  const writes: {id?: string; revision?: number; document: {projectId: string}}[] = [];
  await page.route('**/api/account', async route => {
    const {step, payload} = route.request().postDataJSON();
    if (step === 'capabilities') return route.fulfill({json:{privateWorkspaceEnabled:true}});
    if (step !== 'workspace' || payload.operation !== 'project-save') return route.fallback();
    writes.push(payload);
    const data = {
      id: payload.id ?? 'row-' + writes.length,
      native_id: payload.document.projectId,
      title: payload.document.state.projectName,
      revision: (payload.revision ?? 0) + 1,
      updated_at: new Date().toISOString(),
    };
    return route.fulfill({json:{step:'workspace', data}});
  });
  await page.goto('/studio/');
  await page.getByRole('button',{name:'2D',exact:true}).click();
  async function save() {
    await page.getByRole('button',{name:'Save project',exact:true}).click();
    const dialog = page.getByRole('dialog',{name:'Save project'});
    await dialog.getByLabel('Choose a destination',{exact:true}).selectOption('cloud');
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await expect(dialog).toBeHidden();
  }
  await save();
  await save();
  expect(writes[1]).toMatchObject({id:'row-1',revision:1});
  const scenario = createDefaultScenario('Imported A330', 'a330300', 'boarding', [PRESETS[0], PRESETS[5]], 68);
  await page.getByLabel('Import scenario package JSON').setInputFiles({
    name:'import.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(scenario)),
  });
  await expect(page.locator('main.studio-shell')).toContainText(scenario.projectName);
  await save();
  expect(writes).toHaveLength(3);
  expect(writes[2].document.projectId).not.toBe(writes[0].document.projectId);
  expect(writes[2].id).toBeUndefined();
  expect(writes[2].revision).toBeUndefined();
});
