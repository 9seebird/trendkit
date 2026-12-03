import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adFitSize, canShowAdSense} from '../lib/ads.ts';

test('use only an approved banner that fits the actual available width', () => {
  assert.equal(adFitSize(313), null);
  assert.equal(adFitSize(319), null);
  assert.equal(adFitSize(320), 'mobile');
  assert.equal(adFitSize(345), 'mobile');
  assert.equal(adFitSize(727), 'mobile');
  assert.equal(adFitSize(728), 'pc');
  assert.equal(adFitSize(Number.NaN), null);
});
test('AdSense stays off unless explicitly enabled on its public production placement', () => {
  const args=['true','example-client','example-slot','trendkit.app','/'];
  assert.equal(canShowAdSense(...args), true);
  for (const [index,value] of [[0,undefined],[0,'false'],[1,undefined],[2,undefined],[3,'localhost'],[3,'preview.vercel.app'],[3,'trip.trendkit.app'],[4,'/admin'],[4,'/tools']]) {
    const input=[...args];input[index]=value;
    assert.equal(canShowAdSense(...input), false,JSON.stringify(input));
  }
});
