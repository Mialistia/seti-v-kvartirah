"""Проверки И4 независимо от сгенерированных значений."""
import unittest
from engine_i4 import calc


class Regression(unittest.TestCase):
    def test_capacity(self):
        r = calc(dict(cls="К3", level=2, tariff=500,
                      dev=dict(tv=2, console=1, laptop=2, phone=3, pc=1, iot=8)))
        self.assertEqual(r["sh3"]["Beff"], 413.8)
        self.assertEqual(r["rec"]["opt"]["arch"], "В-кабель")
        self.assertEqual(r["rec"]["opt"]["name"], "Mercusys MR1500X")

    def test_powerline(self):
        q = dict(cls="К4", level=2, tariff=500, cable_ok=False, pl_mbps=500,
                 dev=dict(tv=2, console=1, laptop=3, phone=4, pc=1, iot=10))
        r = calc(q)
        self.assertEqual(r["sh8"], [])
        self.assertTrue(r["rec"]["opt"]["incomplete"])
        self.assertEqual(r["rec"]["opt"]["capex"], 11300)
        self.assertEqual(calc(dict(q, pl_cost=2500))["rec"]["opt"]["capex"], 13800)
        self.assertNotIn("opt", calc(dict(q, budget=15000))["rec"])
        self.assertNotIn("opt", calc(dict(q, pl_mbps=490))["rec"])

    def test_width(self):
        r = calc(dict(cls="К1", level=3, tariff=1000, air160=False, dev=dict(tv=1,laptop=1,phone=1,iot=2)))
        self.assertEqual(r["rec"]["opt"]["TCPz"], 721)
        self.assertIn("80 МГц",r["sh7"][1])

    def test_power(self):
        def points(power):
            u = dict(name="Test", type="Mesh-система", std=6, bands=["2,4","5"], wan=1000,
                     lan=4, cls="AX3000", eirp={"5":power}, mesh="EasyMesh", u=2, price=9000)
            return calc(dict(cls="К1", level=1, dev=dict(tv=1), catalog=False, user=[u]))["sh12"]["points"]
        a,b = points(18),points(23)
        self.assertTrue(a)
        for low,high in zip(a,b,strict=True):
            self.assertAlmostEqual(high["P"] - low["P"],5)


if __name__ == "__main__":
    unittest.main()
