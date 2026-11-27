import random

class MockSarvamService:
    def process_audio(self, audio_data: bytes):
        # Simulate processing delay and return mock data
        return {
            "text": "Hello, how can I assist you with your health today?",
            "language": "hi",
            "audio_url": "data:audio/mp3;base64,mockdata"
        }

    def translate(self, text: str, target_lang: str):
        return {"translated_text": f"Mock translation of: {text}"}
