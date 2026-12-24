# Fondant Frenzy BT
An iPhone and iPad app of the website game in `../fondantfrenzy`. Devices link straight to each other
(Apple peer-to-peer Wi-Fi, no router or internet). The website version is not touched: `prepare.py` copies it
into the app each time it is built and swaps in `web/phones-bt.js`.

Build: `python3 prepare.py && xcodegen && open FondantFrenzyBT.xcodeproj`
