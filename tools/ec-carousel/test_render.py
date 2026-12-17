import importlib.util
import unittest
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

spec = importlib.util.spec_from_file_location('renderer', Path(__file__).with_name('render.py'))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)

class LayoutRegression(unittest.TestCase):
    def test_multiline_wrap(self):
        d = ImageDraw.Draw(Image.new('RGB', (500, 500)))
        lines = r.wrap(d, 'First line\nSecond line\r\nThird line', ImageFont.load_default(), 100)
        self.assertTrue(lines)
        self.assertFalse(any('\n' in x or '\r' in x for x in lines))

    def test_fields_do_not_leak_into_copy(self):
        p = r.structured_slide('HI: पहली खुशखबरी\nEN: The first good news\nLABEL: लूका 2:8')
        self.assertEqual(p['hi'], 'पहली खुशखबरी')
        self.assertEqual(p['en'], 'The first good news')
        self.assertEqual(p['label'], 'लूका 2:8')

    def test_legacy_copy_stays_supported(self):
        self.assertIsNone(r.structured_slide('अनुग्रह और आशा'))
        self.assertEqual(r.parse_slide('अनुग्रह और आशा')['kind'], 'text')

    def test_structured_verse_keeps_ov_check(self):
        p = r.structured_slide('HI: “और उस देश में कितने गड़ेरिये थे।” — लूका 2:8\nEN: Shepherds in that country.\nLABEL: Advent')
        self.assertEqual(p['kind'], 'verse')
        self.assertEqual(p['check'][1:], ('लूका', '2', '8', None))
        with self.assertRaises(r.ContentError):
            r.check_verse(*p['check'], '/nonexistent-no-fetch', False)

    def test_closing_takeaway_drops_generic_cta(self):
        self.assertEqual(r.takeaway('यह किसे भेजेंगे? सेव और शेयर करें। ‘खुशखबरी’ गीत YouTube पर।'), 'यह किसे भेजेंगे?')
        self.assertEqual(r.takeaway("Jesus' light for you in one word? (e.g. hope) Save and share."), "Jesus' light for you in one word?")
        self.assertEqual(r.takeaway('सेव और शेयर करें।'), '')

if __name__ == '__main__':
    unittest.main()
