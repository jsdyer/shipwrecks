# Shipwreck Explorer

Explore Canadian marine history through vessel names, wreck dates, recorded events, coastal locations, an interactive map and a filterable timeline.

<!-- coolcode:guide -->
How could one Halifax tug sink three times? Follow Sambro through the Halifax Explosion, its return as Erg and two sinkings 49 days apart in 1943. Switch to Parisian to see two different vessels with the same name. Open a report for the original data, or pick a numbered map marker to explore nearby records.
<!-- /coolcode:guide -->

- The search matches vessel names, places, events, dates and available vessel details. Use quotes for a phrase.
- Choose a 25-year interval in the timeline or filter by era and event. Zoom or pan the map and select **Search this map view** to limit results to the visible positions.
- Open a vessel record to see its available details, copy a direct explorer link, and follow the government’s own map or data row.

## Following repeated names

[Start the Halifax tug timeline](https://coolcode.ca/shipwrecks/?log=erg&entry=1#logbook), or [open the third sinking](https://coolcode.ca/shipwrecks/?log=erg&entry=5#logbook). The [Nova Scotia Museum’s account](https://news.novascotia.ca/en/2003/11/13/new-shipwreck-display-opens-maritime-museum) connects the steam tug Sambro with the later diesel workboat Erg and describes both recoveries. The three Nova Scotia database reports all use the name Erg, even for 1917. The map layer gives different official numbers for the first two entries, 134463 and 134462. The report for August 24 has no number. We retain each value. The account and the [memorial listing](https://www.veterans.gc.ca/en/remembrance/memorials/canada/erg-plaque) connect the vessel’s two names.

The museum puts the July 1943 sinking on the day of the collision. A [Nova Scotia Archives photo caption](https://archives.novascotia.ca/shipwrecks/archives/?ID=40) gives the following day. The timeline’s interval subtracts the July 6 collision date in the provincial register from its August 24 sinking date, giving 49 calendar days. The scene is a symbolic illustration. No additional site positions are supplied.

- **Parisian** compares the wooden schooner recorded in 1898 with the steel steamer recorded in 1905.
- **A. W. Perry** has nine incident reports from 1906 to 1915. Review the event type in each row. Only the final record lists a total loss.
- **Explore all repeated names** searches the Nova Scotia collection alone. It groups cleaned names after case folding and removes the “Unknown” group. The July 5, 2024 data edition yields 591 repeated names across 1,604 of the 4,939 Nova Scotia reports. These counts measure records. Name matches alone cannot establish vessel identity. A January 1 value may be approximate. Share links carry the spelling and step number. Individual record links retain their own stable IDs.

Open **Compare the records and check sources** for the exact reports, map row numbers and references. Vessel details can come from the province’s separate map layer. Source JSON links use the original vessel name and the event date when available, so the two identically named 1943 entries open separately. The 14 reviewed examples are preserved as a small regression sample in `tests/fixtures/logbook.json` with the CSV edition, checksum and map row IDs. Contains information licensed under the [Open Government Licence – Nova Scotia](https://support.novascotia.ca/services/open-data-portal-licence).

## Expand or customize

New repeated names enter the list during the regular refresh. To add a documented feature, check the source name, dates, event, location and map fields against the CSV and source map. Enter the chronological list of record IDs in `features` in `web/logbook-model.mjs`, along with the lower-case name, label, question and source-based introduction. Include a field check for any explanation that relies on the extra map fields. Provide corroborating sources for claims that two entries refer to one vessel. If the reviewed IDs or required fields change, the ordinary chronological entries replace that feature pending review. Preserve previous evidence and supply a new fixture for a new edition. Update the example checks, run the commands below and review `python3 tests/regional_browser.py` at both widths before pushing to main.

## Reading the chart

The chart faces north. Numbered circles group records within the current view. Their positions average the contributing map points. Grouping changes with zoom and screen size, and several records can share the same published position. Choose **Show more vessels** for the next 24 entries in a large group. Place labels can move slightly to avoid a marker or disappear when there is no room.

The chart colours live in `web/map.js`, with matching key colours and page typography in `web/style.css`. The compass is a local SVG. Keep the white single markers distinct from numbered gold groups on both water and land. After visual changes run `tests/regional_browser.py` against the built site and review the gallery image in the main CoolCode repository.

## Data and coverage

The application uses the [official dataset](https://data.novascotia.ca/Arts-Culture-and-History/Marine-Heritage-Shipwrecks-Database/rq3a-h5hk), its [full public SODA3 CSV export](https://data.novascotia.ca/api/v3/views/rq3a-h5hk/export.csv), and [Socrata metadata](https://data.novascotia.ca/api/views/rq3a-h5hk.json). The export needs no API key and replaces the retired `rows.csv` download. The portal links to the [official map](https://experience.arcgis.com/experience/eac46ae693a3468994ae0697a0c03f40), which uses a separate [licensed map layer](https://www.arcgis.com/home/item.html?id=b98081aed2db421eb35cc962068feb3a). The builder joins unambiguous vessel name, event date and location matches across those sources after normalizing spelling punctuation, but does not guess at conflicts or missing coordinates. It retains every CSV row. The map uses approximate published locations within its Atlantic Canada extent. Additional vessel fields are shown only when available.

The Nova Scotia snapshot contains 4,939 records dated 1583–2001, with 4,019 records plotted. It has 54 records dated August 24, 1873. It covers a portion of known shipwrecks. Dates and events are recorded as published, including records where the vessel was later refloated or repaired. See the [Nova Scotia Archives exhibit](https://archives.novascotia.ca/shipwrecks/) for historical context and images.

Contains information licensed under the [Open Government Licence – Nova Scotia](https://support.novascotia.ca/services/open-data-portal-licence). Base coastline is a cropped, simplified version of Natural Earth 1:10m land [v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2), [public domain](https://www.naturalearthdata.com/about/terms-of-use/).

## Build and refresh

The build uses Python 3’s standard library. GitHub Pages serves the generated files, and search, map and timeline interactions run in the browser.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8080 --directory dist
```

Open `http://localhost:8080/`. Use `--output` for an alternate build directory. Build inputs are downloaded from the official CSV, metadata and map endpoints. For reproducible checks with saved official responses, `--inputs <directory>` accepts `wrecks.csv`, `source.json`, `map-count.json`, and a `map-{offset}.json` file for each 1,800-feature page. The output includes a normalized searchable field for each record, the CSV checksum, and separate dataset-update and snapshot-check dates.

The GitHub Actions workflow checks for source updates daily and can also be run manually from **Actions**. It builds and uploads `dist/` as a GitHub Pages artifact. The build checks that the data edition stayed the same during the CSV download. It checks the headers, row count and nonempty count of every field against the province’s metadata before adding map details. The map layer has its own record count. If either download fails these checks the previous successful deployment stays available. The source dates in the footer distinguish the province’s last data update from the most recent successful download. GitHub Pages uses GitHub Actions as the publishing source, with the custom domain inherited from the existing CoolCode.ca site.

**Nearby heritage** opens a radius search that combines plotted wrecks and matched Canadian Register of Historic Places entries in [Forgotten Places](https://coolcode.ca/forgottenplaces/#nearby). Plotted vessel records can start that search at the wreck's published approximate coordinates. The build publishes `data/nearby.json` as a compact index for the shared view.


## Ontario collection

Choose **Ontario · Tobermory** or the Tobermory shortcut to see 18 wreck sites in and near Fathom Five. The result list, map-view search, timeline, vessel details and nearby index include this collection. Month-only, year-only and missing dates retain their original precision. Deliberate sinkings and relocated wrecks are identified separately.

The maintained site edition in `scripts/fathom-five.csv` pairs factual vessel details in Parks Canada’s [Fathom Five guide](https://parks.canada.ca/amnc-nmca/on/fathomfive/activ/plong-dive) and [harbour guide](https://parks.canada.ca/amnc-nmca/on/fathomfive/activ/plong-dive/activ2a) with numbered site locations in its [2024 Dive and Snorkel brochure](https://parks.canada.ca/-/media/pn-np/on/bruce/wet4/pdf/dive-guide-ffnmp.pdf). Positions are historical site references. For the Minch this edition uses the inner site. The Caroline Rose record flags a discrepancy between the brochure position and the provincial shoreline. The map uses a regional clipping of Natural Earth v5.1.2 [1:10m lakes](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_10m_lakes.geojson). The Nova Scotia input refresh runs daily and the Ontario edition is reviewed against new guides.

The local Tobermory inset uses the [Ontario Hydro Network Waterbody layer](https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_OPEN_DATA/LIO_Open01/MapServer/25) under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario). It retains harbour and island boundaries at the wreck-site zoom level. To regenerate the two-scale bundled geometry, use Python with GDAL bindings and run `python3 scripts/build_huron_shoreline.py`. The daily wreck refresh uses the checked-in geometry.

## Regional history and refresh

The [regional guide](https://coolcode.ca/shipwrecks/regions/) links each selected record to the source and the interactive explorer. Collection sizes reflect different archives and sampling decisions. One vessel can have different reports. An event date may refer to abandonment. The five additional eastern and northern collections have no verified plotted positions in this edition. The timeline and text search still include them.

For the Pacific collection, the [Parks Canada 2025 West Coast Trail map](https://parks.canada.ca/-/media/pn-np/bc/pacificrim/wet4/visit/pdf/wct_en-2025-web.pdf) supplies general shipwreck symbols. The positions can be several kilometres off, may appear inland and are unsuitable for navigation or site finding. The radius index excludes those estimates. In the nearby file, mapped counts the smaller distance index and atlasMapped counts all plotted records. The full archive count stays available in count.

To expand or refresh the selection, review each linked primary record, edit scripts/regional.csv and the REGIONS labels in scripts/build.py, and update the source review dates there. Leave coordinates empty without a documented position. Check the map extent and region reset behaviour before adding a new mapped area. Keep uncertain identifications and original date precision explicit. For a new trail map edition, review scripts/pacific-markers.csv, update the guide URL and recalibrate the named landmarks in scripts/pacific.py using the [Canadian Geographical Names Database](https://geogratis.gc.ca/services/geoname/en/geonames.json?q=Pachena%20Point&province=59). The two pages have separate scale and rotation fits. The output rounds positions to hundredths of a degree. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

The Pacific shoreline uses the public-domain Natural Earth 1:10m land polygons. To regenerate, run `ogr2ogr -f GeoJSON west.json ne_10m_land.shp -clipsrc -131 45 -120 53 -simplify 0.0008 -lco COORDINATE_PRECISION=4`. Write the Polygon coordinates and each MultiPolygon member as a single JSON array of polygons in web/pacific-land.json. The daily build uses this checked-in outline.

Run the unit tests and build above, then `python3 tests/regional_browser.py` with Playwright Chromium installed. Check dist/regions/index.html and dist/sitemap.xml, then commit the reviewed source changes to main for publication. These editorial sources use the existing build and require no credentials.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/shipwrecks/actions) with the [published freshness data](https://coolcode.ca/shipwrecks/data/nearby.json).
<!-- /schedule-reliability -->
