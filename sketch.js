let rainData = null;
let geoMap = {}; // 用於儲存測站名稱對應的經緯度
let lastUpdate = "";

// 台北市主要測站經緯度座標對照表 (用於地圖定位)
const stationCoords = {
  "湖田國小": { lat: 25.1528, lon: 121.5323 },
  "大屯國小": { lat: 25.1741, lon: 121.4925 },
  "桃源國中": { lat: 25.1397, lon: 121.4914 },
  "北投國小": { lat: 25.1321, lon: 121.5005 },
  "陽明高中": { lat: 25.0945, lon: 121.5148 },
  "太平國小": { lat: 25.0610, lon: 121.5111 },
  "民生國中": { lat: 25.0602, lon: 121.5606 },
  "中正國中": { lat: 25.0336, lon: 121.5201 },
  "三興國小": { lat: 25.0303, lon: 121.5583 },
  "格致國中": { lat: 25.1362, lon: 121.5387 },
  "平等國小": { lat: 25.1278, lon: 121.5714 },
  "至善國中": { lat: 25.1014, lon: 121.5489 },
  "碧湖國小": { lat: 25.0811, lon: 121.5878 },
  "東湖國小": { lat: 25.0689, lon: 121.6169 },
  "瑠公國中": { lat: 25.0372, lon: 121.5847 },
  "舊莊國小": { lat: 25.0402, lon: 121.6186 },
  "博嘉國小": { lat: 25.0000, lon: 121.5886 },
  "北政國中": { lat: 24.9861, lon: 121.5786 },
  "長安國小": { lat: 25.0489, lon: 121.5283 },
  "萬華國中": { lat: 25.0278, lon: 121.4986 },
  "台灣大學(新)": { lat: 25.0175, lon: 121.5397 },
  "雙園": { lat: 25.0232, lon: 121.4925 },
  "中洲": { lat: 25.1235, lon: 121.4608 }
};
let statusMessage = "正在初始化資料...";
let hoveredStation = null; // 紀錄滑鼠目前移到的測站
let selectedStation = null; // 紀錄點擊選取的測站
let maxRainButton; // 跳轉按鈕

// Mappa 相關變數
let myMap;
let canvas;
const mappa = new Mappa('Leaflet');

// 地圖設定：中心點設在台北市 (25.03, 121.56)
const options = {
  lat: 25.0478,
  lng: 121.5319,
  zoom: 12,
  style: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
};

function setup() {
  canvas = createCanvas(windowWidth, windowHeight);
  
  // 初始化地圖
  myMap = mappa.tileMap(options);
  myMap.overlay(canvas);

  // 建立跳轉按鈕
  maxRainButton = createButton('🔍 跳轉至雨量最大站');
  maxRainButton.position(20, 145);
  maxRainButton.style('padding', '8px 12px');
  maxRainButton.style('background-color', '#ff4444');
  maxRainButton.style('color', 'white');
  maxRainButton.style('border', 'none');
  maxRainButton.style('border-radius', '4px');
  maxRainButton.style('cursor', 'pointer');
  maxRainButton.style('font-weight', 'bold');
  maxRainButton.mousePressed(goToMaxRainStation);

  fetchGeoData(); // 先取得經緯度對照表
  fetchRainData();
  
  // 每 10 分鐘自動更新一次資料 (600,000 毫秒)
  setInterval(fetchRainData, 600000);
}

function fetchRainData() {
  // 台北市政府原始 API 網址
  const targetUrl = "https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D";
  
  // 更換為 corsproxy.io，這通常比 allorigins 快一些
  const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
  
  statusMessage = "正在更新雨量資料...";
  loadJSON(proxyUrl, (data) => {
    rainData = data;
    lastUpdate = new Date().toLocaleTimeString();
    statusMessage = "";
  }, (err) => {
    statusMessage = "讀取失敗，請重新整理網頁或稍候再試。";
  });
}

function goToMaxRainStation() {
  if (!rainData || !Array.isArray(rainData) || rainData.length === 0) return;

  let maxRain = -1;
  let targetStation = null;

  // 尋找雨量最大的測站
  for (let st of rainData) {
    let r = parseFloat(st.rain);
    if (r > maxRain) {
      maxRain = r;
      targetStation = st;
    }
  }

  if (targetStation) {
    let coords = getStationCoords(targetStation.stationName);
    if (coords) {
      // 使用 Leaflet 的 setView 方法跳轉，縮放層級設為 14
      myMap.map.setView([coords.lat, coords.lon], 14);
      selectedStation = targetStation; // 同時選取該站點顯示資訊
    }
  }
}

function fetchGeoData() {
  // 中央氣象署測站資料 API
  const geoUrl = "https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0002-001?Authorization=rdec-key-123-45678-011121314";
  const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(geoUrl)}`;

  loadJSON(proxyUrl, (data) => {
    if (data && data.records && data.records.Station) {
      // 建立名稱與座標的對照表
      data.records.Station.forEach(s => {
        geoMap[s.StationName] = {
          lat: parseFloat(s.GeoInfo.Coordinates[0].StationLatitude),
          lon: parseFloat(s.GeoInfo.Coordinates[0].StationLongitude)
        };
      });
      console.log("經緯度資料庫已建立");
    }
  });
}

// 輔助函式：根據站名取得經緯度
function getStationCoords(name) {
  let coords = stationCoords[name];
  if (!coords) coords = geoMap[name];
  if (!coords) coords = geoMap[name.replace('台北', '臺北')];
  return coords;
}

function draw() {
  // 使用 clear() 取代 background()，畫布才會變透明看到底層地圖
  clear();

  hoveredStation = null; // 每一幀重新檢查懸停
  let isAnyHovered = false; // 用於判斷是否需要改變游標形狀

  if (rainData && Array.isArray(rainData)) {
    for (let i = 0; i < rainData.length; i++) {
      let st = rainData[i];
      // 優先從手動維護的 stationCoords 中找出該站的經緯度
      let coords = stationCoords[st.stationName];

      // 如果手動資料中沒有，則嘗試從 CWA 資料中找出
      if (!coords) {
        coords = geoMap[st.stationName];
      }
      // 如果 CWA 資料中也沒有，嘗試去掉名稱中的"台北"或"臺北"字進行模糊匹配
      if (!coords) {
        coords = geoMap[st.stationName.replace('台北', '臺北')];
      }
      
      if (coords) {
        // 將經緯度轉換為畫布像素座標
        const pos = myMap.latLngToPixel(coords.lat, coords.lon);
      
      // 只繪製在目前畫面範圍內的點
      if (pos.x > 0 && pos.x < width && pos.y > 0 && pos.y < height) {
        let rainVal = parseFloat(st.rain);
        
        // 根據雨量決定顏色與大小
        stroke(255, 50, 50, 200); // 紅色邊框
        strokeWeight(2);
        
        // 如果是選取的站點，圓標改為黃色亮顯
        if (selectedStation && selectedStation.stationName === st.stationName) {
          fill(255, 255, 0, 220); // 選取時亮黃色
        } else {
          // 預設為紅色圓標，提高不透明度
          fill(255, 0, 0, 200); 
        }
        
        let size = map(rainVal, 0, 50, 10, 60); // 雨量愈大圓點愈大
        ellipse(pos.x, pos.y, size, size);

        // 在地圖圓標旁顯示站名
        push();
        fill(0);               // 文字顏色：黑色
        stroke(255);           // 文字外框：白色（增加辨識度）
        strokeWeight(3);
        textAlign(CENTER, TOP);
        textSize(12);
        text(st.stationName, pos.x, pos.y + size / 2 + 2);
        pop();

        // 檢查滑鼠是否懸停在圓點上
        let d = dist(mouseX, mouseY, pos.x, pos.y);
        if (d < size / 2 + 5) {
          hoveredStation = st;
          isAnyHovered = true;
        }
      }
    }
  }
  }

  // 根據懸停狀態改變游標形狀，增加互動感
  if (isAnyHovered) {
    cursor(HAND);
  } else {
    cursor(ARROW);
  }

  // 繪製懸停視窗 (Tooltip)
  if (hoveredStation) {
    drawTooltip(mouseX, mouseY, hoveredStation);
  }

  // 繪製資訊面板，避免文字在地圖上看不清楚
  fill(255, 255, 255, 220);
  noStroke();
  
  // 動態調整面板高度
  let panelHeight = selectedStation ? 115 : 85;
  rect(10, 10, 320, panelHeight, 5);
  
  fill(0);
  textAlign(LEFT, TOP);
  textSize(20);
  textStyle(BOLD);
  text("台北市即時雨量地圖", 20, 20);
  
  textStyle(NORMAL);
  textSize(12);
  text(`更新時間: ${lastUpdate || "取得中..."}`, 20, 45);
  if (statusMessage) {
    text(statusMessage, 20, 60);
  }

  // 顯示選取站點詳細資訊
  if (selectedStation) {
    fill(200, 0, 0);
    textStyle(BOLD);
    text(`選取測站: ${selectedStation.stationName}`, 20, 75);
    text(`即時雨量: ${selectedStation.rain} mm`, 20, 95);
  } else {
    fill(100);
    text("點擊地圖圓標可查看詳細雨量", 20, 75);
  }
}

// 繪製提示框函式
function drawTooltip(x, y, st) {
  let padding = 10;
  let txt = `測站: ${st.stationName}\n即時雨量: ${st.rain} mm`;
  
  textSize(14);
  let tw = textWidth(txt) + padding * 2;
  let th = 45;

  fill(0, 0, 0, 200);
  noStroke();
  rect(x + 15, y - 20, tw, th, 5);

  fill(255);
  textAlign(LEFT, TOP);
  text(txt, x + 15 + padding, y - 20 + padding);
}

// 處理滑鼠點擊偵測
function mousePressed() {
  if (rainData && Array.isArray(rainData)) {
    for (let i = 0; i < rainData.length; i++) {
      let st = rainData[i];
      let coords = getStationCoords(st.stationName);
      if (coords) {
        const pos = myMap.latLngToPixel(coords.lat, coords.lon);
        let rainVal = parseFloat(st.rain);
        let size = map(rainVal, 0, 50, 10, 60);
        if (dist(mouseX, mouseY, pos.x, pos.y) < size / 2 + 5) {
          selectedStation = st; // 更新選取狀態
          return; // 找到後立即返回，避免選到重疊的點
        }
      }
    }
  }
  selectedStation = null; // 若點擊空白處則取消選取
}

// 當視窗大小改變時，自動調整畫布大小
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
