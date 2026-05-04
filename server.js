const cors = require("cors");
const express = require("express");
const OpenAI = require("openai");

const app = express();

app.use(cors());
app.use(express.json());

const client = new OpenAI({
  apiKey: "",
});

app.get("/", (req, res) => {
  res.send("백엔드 서버 실행중");
});

function normalizePlaceKeys(data) {
  const keyMap = {
    계획이름: "planName",
    planname: "planName",
    계획일: "planDate",
    계획날짜: "planDate",
    여행일: "planDate",
    여행날짜: "planDate",
    plancontent: "planContent",
    계획내용: "planContent",
    설명: "description",
    planplaces: "planPlaces",
    장소들: "planPlaces",
    title: "title",
    제목: "title",
    장소: "title",
    date: "date",
    날짜: "date",
    latitude: "latitude",
    위도: "latitude",
    longitude: "longitude",
    경도: "longitude",
    time: "time",
    시간: "time",
    description: "description",
    내용: "description",
  };

  if (Array.isArray(data)) {
    return data.map(normalizePlaceKeys);
  }

  if (data && typeof data === "object") {
    const result = {};

    for (const [key, value] of Object.entries(data)) {
      const normalizedKey = keyMap[key] || key;
      result[normalizedKey] = normalizePlaceKeys(value);
    }

    return result;
  }

  return data;
}

function extractJson(text) {
  if (!text) return null;

  // ```json ... ``` 제거
  const cleaned = text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1) {
    return null;
  }

  return cleaned.slice(start, end + 1);
}

app.post("/ai", async (req, res) => {
  try {
    const userPrompt = req.body.prompt;

    const today_str = "2026-04-13";
    const after_3days = "2026-04-15";

    const prompt = `
You must generate ONLY JSON.

Use EXACTLY these keys in English:
planName, planDate, planContent, planPlaces, title, date, latitude, longitude, time, description

DO NOT use Korean keys.
DO NOT translate keys.
If keys are not in English, regenerate the response.

JSON format:

{
  "planName": "Trip name",
  "planDate": "${today_str} ~ ${after_3days}",
  "planContent": "Description",
  "planPlaces": [
    {
      "title": "Place name",
      "date": "${today_str}",
      "latitude": 35.1796,
      "longitude": 129.0756,
      "time": "10:00-12:00",
      "description": "Description"
    }
  ]
}

Rules:
- Return ONLY JSON (no explanation)
- At least 3 places
- latitude and longitude must be real numbers
- If no location: planPlaces = []
If the user does not clearly mention a city, country, or specific place, do not guess a destination.

If the user says things like "I want to travel" or "여행하고 싶어요", you must NOT generate a travel plan.

Instead:
- planPlaces must be []
- planContent should ask the user which place they want to travel to
`;

    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: prompt + "\\n\\n사용자 요청: " + userPrompt,
        },
      ],
    });

    const raw = response.choices[0].message.content;
console.log("원본 응답:", raw);

const jsonText = extractJson(raw);

if (!jsonText) {
  console.error("JSON 추출 실패:", raw);
  return res.status(500).send("JSON 추출 실패");
}

let parsed;
try {
  parsed = JSON.parse(jsonText);
} catch (e) {
  console.error("JSON 파싱 실패:", jsonText);
  return res.status(500).send("JSON 파싱 실패");
}

const normalized = normalizePlaceKeys(parsed);
res.json(normalized);

  } catch (error) {
    console.error(error);
    res.status(500).send("에러 발생");
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
