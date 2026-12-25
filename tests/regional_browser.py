"""Check the built regional explorer in Chromium."""
import os
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
def run():
    nearby = json.loads((ROOT/'dist/data/nearby.json').read_text())
    assert nearby['meta']['mapped'] == len(nearby['rows'])
    assert all(not row['id'].startswith('bc-') for row in nearby['rows'])
    directory = ROOT / 'browser-checks'
    directory.mkdir(exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT/'dist')) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(viewport={'width': 1240, 'height': 900})
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.route('**/assets/tool-metrics.js', lambda route: route.fulfill(body='', content_type='text/javascript'))
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                page.locator('.wreck-row').first.wait_for()
                # Recreate the visible chart at its exact size. Every source record
                # in view belongs to one selectable marker, including dense areas.
                group = page.evaluate("""async () => {
                    const {WreckMap} = await import('./map.js');
                    const rect = document.querySelector('#map').getBoundingClientRect();
                    const canvas = document.createElement('canvas');
                    Object.assign(canvas.style, {position:'fixed',left:'-3000px',
                        width:rect.width+'px',height:rect.height+'px'});
                    document.body.append(canvas);
                    const chart = new WreckMap(canvas, () => {}, () => {});
                    const {rows} = await (await fetch('./data/wrecks.json')).json();
                    chart.setRows(rows);
                    chart.draw();
                    const expected = rows.filter(r => chart.visible(r.point));
                    const actual = chart.points.flatMap(p => p.rows);
                    if (actual.length !== expected.length || new Set(actual).size !== expected.length)
                        throw Error('Grouped map lost or duplicated a record');
                    for (const p of chart.points) {
                        if (chart.hit(p.x,p.y) !== p || chart.points.some(q =>
                            p !== q && Math.hypot(p.x-q.x,p.y-q.y) < p.r+q.r))
                            throw Error('Overlapping or unreachable marker');
                    }
                    const largest = chart.points.sort((a,b) => b.rows.length-a.rows.length)[0];
                    chart.observer.disconnect();
                    canvas.remove();
                    return {x:largest.x,y:largest.y};
                }""")
                page.locator('#map').click(position=group)
                assert page.locator('.point-link').count() == 24
                page.get_by_role('button', name='Show more vessels').click()
                assert page.locator('.point-link').count() == 48
                page.locator('.point-link').nth(24).click()
                page.locator('#record[open]').wait_for()
                page.get_by_role('button',name='Close',exact=True).click()
                page.get_by_role('button', name='Tobermory wrecks').click()
                assert page.locator('#region').input_value() == 'ON'
                assert page.locator('#status').inner_text() == '18 records'
                page.locator('#query').fill('Arabia')
                page.get_by_role('button', name='Arabia', exact=True).click()
                assert '1884' in page.locator('#record-body').inner_text()
                assert page.locator('#record-body a').filter(has_text='Parks Canada').count() == 1
                page.get_by_role('button', name='Show on map').click()
                page.locator('#map-filter').check()
                assert page.locator('#status').inner_text() == '1 record'
                page.locator('#map-filter').uncheck()
                page.locator('#query').fill('')
                page.locator('#map-home').click()
                page.locator('#map').screenshot(path=directory/'tobermory-map.png')
                page.screenshot(path=directory/'desktop.png', full_page=True)
                page.set_viewport_size({'width': 390, 'height': 844})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.screenshot(path=directory/'mobile.png', full_page=True)
                page.get_by_role('button', name='Vancouver Island wrecks').click()
                assert 'in view' in page.locator('#map-count').inner_text()
                assert not page.locator('#map-count').inner_text().startswith('0 ')
                page.locator('#map').screenshot(path=directory/'pacific.png')
                page.locator('#query').fill('Valencia')
                page.get_by_role('button', name='Valencia', exact=True).click()
                assert 'kilometres' in page.locator('#record-body').inner_text()
                page.get_by_role('button',name='Close',exact=True).click()
                page.get_by_role('button',name='Rimouski').click()
                assert page.locator('.map-panel').is_hidden()
                page.get_by_role('button',name='RMS Empress of Ireland').click()
                assert 'historicplaces.ca' in page.locator('#record-body a').first.get_attribute('href')
                page.set_viewport_size({'width':320,'height':700})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.goto(f'http://127.0.0.1:{server.server_port}/regions/')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.get_by_role('link',name='Marco Polo',exact=True).click()
                page.locator('#record[open]').wait_for()
                assert page.locator('#region').input_value() == 'PE'
                base=f'http://127.0.0.1:{server.server_port}/'
                for width in (320,1140):
                    page.set_viewport_size({'width':width,'height':900})
                    page.goto(base+'?log=erg&entry=5#logbook')
                    log=lambda name:page.locator('#log-'+name)
                    log('heading').wait_for()
                    assert '49 days' in log('finding').inner_text()
                    assert 'deliberate' in log('heading').inner_text()
                    assert '1943' in log('when').inner_text()
                    log('record').click()
                    page.locator('#record[open]').wait_for()
                    assert '1943-08-24' in page.locator('#record-body a').last.get_attribute('href')
                    page.keyboard.press('Escape')
                    page.locator('#record').wait_for(state='hidden')
                    assert page.url.endswith('entry=5#logbook')
                    log('first').press('Enter')
                    assert 'Sambro' in log('heading').inner_text()
                    log('next').press('Enter')
                    assert '1927' in log('when').inner_text()
                    assert log('record').is_hidden()
                    log('next').click()
                    assert '1943' in log('when').inner_text() and 'Nineteen' in log('text').inner_text()
                    log('summary').click()
                    assert log('evidence').locator('button').count()==3
                    assert '134463' in log('evidence').inner_text() and '134462' in log('evidence').inner_text()
                    assert 'news.novascotia.ca' in log('museum').get_attribute('href')
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    log('summary').click()
                    log('parisian').click()
                    assert 'wooden' in log('heading').inner_text()
                    log('next').click()
                    assert 'steel' in log('heading').inner_text()
                    log('perry').click()
                    assert log('list').locator('button').count()==9
                    log('select').select_option('mary')
                    assert 'Mary' in log('title').inner_text()
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    page.reload()
                    log('title').wait_for()
                    assert 'Mary' in log('title').inner_text()
                    assert log('link').get_attribute('href')=='?log=mary&entry=1#logbook'
                page.goto(base+'?log=missing&entry=7#logbook')
                log('info').wait_for()
                page.goto(base)
                log('open').click()
                assert 'Sambro' in log('heading').inner_text()
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()

if __name__ == '__main__':
    run()
