const {test,expect}=require('@playwright/test');
test('Goti responde a una pregunta coloquial en la tienda y conserva las órdenes locales',async({page})=>{
  await page.goto('/catalogo.html');
  const goti=page.locator('farmacia-mascota');
  await goti.locator('#launcher').click();
  await expect(goti.getByRole('combobox',{name:'Modo',exact:true})).toHaveCount(0);
  await expect(goti.locator('#panel')).not.toContainText(/Gemini|Google/i);
  await goti.locator('#input').fill('bro, ¿hasta qué hora atienden?');
  await goti.locator('#input').press('Enter');
  await expect(goti.getByRole('log')).toContainText('19:00');
  await goti.locator('#input').fill('¿Tienen Eucerim?');await goti.locator('#input').press('Enter');
  await expect(goti.locator('.companion-card').first()).toContainText('Eucerin');
  await goti.locator('#input').fill('Cuéntame un chiste');await goti.locator('#input').press('Enter');
  await expect(goti.getByRole('log')).toContainText('fuera de mis límites');
  await goti.locator('#input').fill('hola');await goti.locator('#input').press('Enter');
  await expect(goti.getByRole('log')).toContainText('Puedo guiarte');
  for(const [question,expected] of [['Gracias, pana','Con gusto'],['¿Atienden y hacen entregas a domicilio?','hacemos entregas'],['¿Y el domingo?','domingo queda fuera']]){
    await goti.locator('#input').fill(question);await goti.locator('#input').press('Enter');
    await expect(goti.getByRole('log')).toContainText(expected);
  }
});
