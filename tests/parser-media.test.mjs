import assert from 'node:assert/strict';
import test from 'node:test';

import { parseBookmarksPage } from '../lib/parser.js';

function pageWithMedia(media) {
  return {
    data: {
      bookmark_timeline_v2: {
        timeline: {
          instructions: [{
            type: 'TimelineAddEntries',
            entries: [{
              entryId: 'tweet-300',
              sortIndex: '1234567890',
              content: {
                itemContent: {
                  tweet_results: {
                    result: {
                      rest_id: '300',
                      legacy: {
                        full_text: 'photo formats',
                        extended_entities: { media },
                      },
                    },
                  },
                },
              },
            }],
          }],
        },
      },
    },
  };
}

test('requests original photos using their actual path extension as format', () => {
  const result = parseBookmarksPage(pageWithMedia([
    { type: 'photo', media_url_https: 'https://pbs.twimg.com/media/image.png' },
    { type: 'photo', media_url_https: 'https://pbs.twimg.com/media/image.jpg' },
  ]));

  assert.equal(result.tweets.length, 1);
  assert.deepEqual(result.tweets[0].media.map(({ url }) => url), [
    'https://pbs.twimg.com/media/image?format=png&name=orig',
    'https://pbs.twimg.com/media/image?format=jpg&name=orig',
  ]);
});
