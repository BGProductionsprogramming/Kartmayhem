# Fondant Frenzy BT and Domestic Drift BT
iPhone and iPad apps of the two website games. Devices link straight to each other (Apple peer-to-peer Wi-Fi,
no router or internet). The website games are not touched: `prepare.py` copies them into the apps each time they are
built and swaps in `web/phones-bt.js`.

Build: `python3 prepare.py && xcodegen && open BTApps.xcodeproj`
