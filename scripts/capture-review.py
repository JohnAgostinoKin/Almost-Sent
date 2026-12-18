#!/usr/bin/env python3
"""Capture one live attempt per fixed review input, including every failure."""
import argparse
import datetime
import http.cookiejar
import json
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Preview URL; may include its temporary _vercel_share query')
    parser.add_argument('--engine', required=True)
    parser.add_argument('--commit', required=True)
    parser.add_argument('--batch-id', required=True)
    parser.add_argument('--inputs', default='bake/shock-rating-inputs.json')
    parser.add_argument('--output', required=True, help='New JSON path; existing files are never overwritten')
    args = parser.parse_args()
    destination = pathlib.Path(args.output)
    if destination.exists():
        parser.error('Output already exists; choose a new batch path.')
    source = urllib.parse.urlsplit(args.url)
    if source.scheme != 'https' or not source.netloc:
        parser.error('An HTTPS preview URL is required.')
    origin = urllib.parse.urlunsplit((source.scheme, source.netloc, '', '', ''))
    endpoint = origin + '/api/generate'
    query = urllib.parse.parse_qs(source.query)
    ping_query = {'ping': '1'}
    if '_vercel_share' in query:
        ping_query['_vercel_share'] = query['_vercel_share'][0]
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    with opener.open(endpoint + '?' + urllib.parse.urlencode(ping_query), timeout=40) as response:
        ping = json.load(response)
    if ping.get('engine') != args.engine:
        raise SystemExit('Preview engine differs from the requested engine. No batch was started.')
    inputs = json.loads(pathlib.Path(args.inputs).read_text())
    if len(inputs) != 25 or len({row['id'] for row in inputs}) != 25:
        raise SystemExit('Expected 25 distinct fixed input cases.')
    report = {
        'batch_id': args.batch_id,
        'created_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'engine_version': args.engine,
        'code_commit': args.commit,
        'method': 'Same 25 fixed fictional scenarios as the v4 baseline; only the text is sent, with historical context labels retained as archival metadata. One request each; first result shown; no rerolls or manual quality selection. All five candidates and errors retained. Two inputs are prompt calibration examples, so this is not a blind evaluation.',
        'calibration_case_ids': ['text-01', 'text-07'],
        'baseline_batch_id': 'shock-2026-12-18-01',
        'rows': [],
    }
    destination.parent.mkdir(parents=True, exist_ok=True)
    previous_started = None
    for number, row in enumerate(inputs, 1):
        if previous_started is not None:
            time.sleep(max(0, 10.5 - (time.monotonic() - previous_started)))
        previous_started = time.monotonic()
        request = urllib.request.Request(endpoint, data=json.dumps({'text': row['text']}).encode(), headers={'Content-Type': 'application/json', 'Origin': origin}, method='POST')
        status = None
        try:
            try:
                response = opener.open(request, timeout=40)
            except urllib.error.HTTPError as error:
                response = error
            with response:
                status = response.status
                data = json.load(response)
            if not isinstance(data, dict):
                raise ValueError('Non-object response')
            data.pop('share_card_url', None)
            for draft in data.get('results', []):
                draft.pop('share_url', None)
        except Exception as error:
            data = {'status': 'transport_error', 'code': type(error).__name__}
        elapsed = round((time.monotonic() - previous_started) * 1000)
        report['rows'].append({**row, 'http_status': status, 'http_roundtrip_ms': elapsed, 'response': data})
        temporary = destination.with_suffix('.tmp')
        temporary.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n')
        temporary.replace(destination)
        print(f"{number}/25 {row['id']} {data.get('status')} {data.get('code', '')} {elapsed}ms", flush=True)
    print('Batch complete. No attempts were rerun.', flush=True)


if __name__ == '__main__':
    main()
