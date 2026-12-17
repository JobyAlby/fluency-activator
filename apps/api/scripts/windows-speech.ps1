$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $speaker.SelectVoice($env:FLUENCY_TTS_VOICE)
  $speaker.SetOutputToWaveFile($env:FLUENCY_TTS_TEMP_FILE)
  $speaker.Speak($env:FLUENCY_TTS_TEXT)
} finally {
  $speaker.Dispose()
}
