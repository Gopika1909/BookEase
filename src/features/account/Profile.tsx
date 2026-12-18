import { useEffect, useRef, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { Maximize, Plus, TriangleAlert, User, ZoomOut } from 'lucide-react'
import { accountFor, saveAccount, taken } from './accounts'
import { ErrorText } from '../../components/ui'

const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

export function ProfileForm({ id, done }: { id: string; done: () => void }) {
  const [profile, setProfile] = useState(
    () => accountFor(id)?.profile ?? { first: '', last: '', username: '', photo: '' },
  )
  const [image, setImage] = useState<File>()
  const [photoError, setPhotoError] = useState('')
  const [nameError, setNameError] = useState('')
  const [failed, setFailed] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const { first, last, username, photo } = profile
  const choose = () => fileInput.current?.click()
  function upload(file?: File) {
    if (!file) return
    setFailed(false)
    if (file.size > 5 * 1024 * 1024)
      return setPhotoError('Image is too large. Please upload a file under 5 MB.')
    if (!photoTypes.includes(file.type)) return setPhotoError('Please upload a JPG, PNG or WebP image.')
    setPhotoError('')
    setImage(file)
  }
  function submit() {
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username))
      return setNameError('Use 3–30 letters, numbers or underscores.')
    if (taken(username, id)) return setNameError('This username is already taken.')
    if (!photo) return setPhotoError('A profile photo is required.')
    try {
      saveAccount(id, { profile: { ...profile, first: first.trim(), last: last.trim() } })
      done()
    } catch {
      setFailed(true)
    }
  }
  function changeName(value: string) {
    setNameError('')
    setProfile({ ...profile, username: value })
  }
  return (
    <div className="profile-layer">
      <input
        ref={fileInput}
        hidden
        type="file"
        accept={photoTypes.join(',')}
        aria-label="Upload photo"
        onChange={(e) => {
          upload(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <form
        className="card profile"
        inert={!!image || failed}
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <h2 id={image || failed ? undefined : 'dialog-title'}>Complete your profile</h2>
        <p>This is how fans will see you.</p>
        <button
          type="button"
          className={'avatar' + (photoError ? ' invalid' : '')}
          aria-label={photo ? 'Change profile photo' : 'Add profile photo'}
          onClick={choose}
        >
          {photo ? (
            <img src={photo} alt="" />
          ) : (
            <>
              <User size={46} strokeWidth={1.6} />
              <span>
                <Plus size={14} />
              </span>
            </>
          )}
        </button>
        {photo && (
          <button type="button" className="replace" onClick={choose}>
            Replace Photo
          </button>
        )}
        {photoError && <ErrorText>{photoError}</ErrorText>}
        <div className="names">
          <label>
            First Name
            <input
              placeholder="First name"
              autoComplete="given-name"
              value={first}
              onChange={(e) => setProfile({ ...profile, first: e.target.value })}
            />
          </label>
          <label>
            Last Name
            <input
              placeholder="Last name"
              autoComplete="family-name"
              value={last}
              onChange={(e) => setProfile({ ...profile, last: e.target.value })}
            />
          </label>
        </div>
        <label>
          Username
          <input
            placeholder="Choose a username"
            autoComplete="username"
            value={username}
            aria-invalid={!!nameError}
            onChange={(e) => changeName(e.target.value)}
          />
        </label>
        {nameError && <ErrorText>{nameError}</ErrorText>}
        {nameError.includes('taken') ? (
          <div className="suggestions">
            Try:
            {[username + '_official', username + '1', username + '2']
              .filter((n) => n.length <= 30 && !taken(n, id))
              .map((n) => (
                <button type="button" key={n} onClick={() => changeName(n)}>
                  {n}
                </button>
              ))}
          </div>
        ) : (
          <div className="profile-url">creators.app/{username || 'username'}</div>
        )}
        <button
          className={'primary' + (photo ? ' purple' : '') + (photoError ? ' muted' : '')}
          disabled={!first.trim() || !last.trim() || !username || !!photoError}
        >
          Continue
        </button>
      </form>
      {failed ? (
        <div className="card crop">
          <h2 id="dialog-title">Upload failed</h2>
          <p>Check your connection and try again.</p>
          <div className="crop-box">
            <TriangleAlert size={54} />
            <span>Upload failed</span>
          </div>
          <div className="crop-actions">
            <button onClick={() => setFailed(false)}>Cancel</button>
            <button className="primary" onClick={choose}>
              Try Again
            </button>
          </div>
        </div>
      ) : (
        image && (
          <PhotoCrop
            file={image}
            cancel={() => setImage(undefined)}
            fail={() => {
              setImage(undefined)
              setFailed(true)
            }}
            save={(data) => {
              setProfile({ ...profile, photo: data })
              setImage(undefined)
            }}
          />
        )
      )}
    </div>
  )
}

function PhotoCrop({
  file,
  cancel,
  fail,
  save,
}: {
  file: File
  cancel: () => void
  fail: () => void
  save: (value: string) => void
}) {
  const [src, setSrc] = useState('')
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area>()
  const image = useRef<HTMLImageElement | null>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  function applyCrop() {
    if (!image.current || !area) return
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 384
      const context = canvas.getContext('2d')
      if (!context) return fail()
      context.drawImage(image.current, area.x, area.y, area.width, area.height, 0, 0, 384, 384)
      save(canvas.toDataURL('image/webp', 0.9))
    } catch {
      fail()
    }
  }
  return (
    <div className="card crop">
      <h2 id="dialog-title">Crop your photo</h2>
      <p>Zoom and reposition your photo to fit the circle.</p>
      <div className="crop-box">
        {src && (
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            objectFit="cover"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            setImageRef={(ref) => {
              image.current = ref.current
            }}
            mediaProps={{ onError: fail }}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        )}
      </div>
      <div className="zoom">
        <ZoomOut size={16} />
        <input
          type="range"
          aria-label="Zoom photo"
          min="1"
          max="3"
          step=".01"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
        />
        <Maximize size={16} />
      </div>
      <div className="crop-actions">
        <button onClick={cancel}>Cancel</button>
        <button className="primary" disabled={!area} onClick={applyCrop}>
          Save Photo
        </button>
      </div>
    </div>
  )
}

